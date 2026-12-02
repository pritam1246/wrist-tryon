// Hand tracking: MediaPipe Hand Landmarker (runs fully locally, GPU delegate)
// plus One-Euro filtering and a 3D wrist-pose solver.
import { FilesetResolver, HandLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';

export async function createHandLandmarker(minConf = 0.5) {
  const fileset = await FilesetResolver.forVisionTasks('./vendor/mediapipe/wasm');
  const opts = (delegate) => ({
    baseOptions: { modelAssetPath: './models/hand_landmarker.task', delegate },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: minConf,
    minHandPresenceConfidence: minConf,
    minTrackingConfidence: minConf,
  });
  try {
    return await HandLandmarker.createFromOptions(fileset, opts('GPU'));
  } catch (e) {
    console.warn('GPU delegate failed, falling back to CPU', e);
    return await HandLandmarker.createFromOptions(fileset, opts('CPU'));
  }
}

// ---------------------------------------------------------------- One Euro
// Casiez et al. 2012 — adaptive low-pass: heavy smoothing when still,
// light smoothing when moving fast (low lag).
class LowPass {
  constructor() { this.y = null; }
  filter(x, a) { this.y = this.y === null ? x : a * x + (1 - a) * this.y; return this.y; }
}
const alpha = (cutoff, dt) => { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); };

export class OneEuro {
  constructor(minCutoff = 1.5, beta = 0.02, dCutoff = 1.0) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff;
    this.x = new LowPass(); this.dx = new LowPass(); this.last = null;
  }
  reset() { this.x = new LowPass(); this.dx = new LowPass(); this.last = null; }
  filter(v, t) {
    if (this.last === null) { this.last = t; this.dx.y = 0; return this.x.filter(v, 1); }
    const dt = Math.max(1e-3, (t - this.last) / 1000); this.last = t;
    const prev = this.x.y;
    const d = this.dx.filter((v - prev) / dt, alpha(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(d);
    return this.x.filter(v, alpha(cutoff, dt));
  }
}

export class LandmarkSmoother {
  constructor(n = 21) {
    this.img = Array.from({ length: n * 3 }, () => new OneEuro());
    this.world = Array.from({ length: n * 3 }, () => new OneEuro());
  }
  configure(smooth, resp) {
    // smooth 0..1 => min cutoff 4Hz .. 0.25Hz ; resp 0..1 => beta
    const minCutoff = 4 * Math.pow(0.0625, smooth);
    const beta = 0.002 + resp * resp * 0.6;
    for (const f of this.img) { f.minCutoff = minCutoff; f.beta = beta * 10; }
    for (const f of this.world) { f.minCutoff = minCutoff; f.beta = beta * 40; }
  }
  reset() { this.img.forEach(f => f.reset()); this.world.forEach(f => f.reset()); }
  apply(lm, wlm, t) {
    const o = [], w = [];
    for (let i = 0; i < lm.length; i++) {
      o.push({ x: this.img[i * 3].filter(lm[i].x, t), y: this.img[i * 3 + 1].filter(lm[i].y, t), z: this.img[i * 3 + 2].filter(lm[i].z, t) });
      w.push({ x: this.world[i * 3].filter(wlm[i].x, t), y: this.world[i * 3 + 1].filter(wlm[i].y, t), z: this.world[i * 3 + 2].filter(wlm[i].z, t) });
    }
    return { lm: o, wlm: w };
  }
}

// ---------------------------------------------------------------- Hand choice
// Verified with real left/right hand footage fed as raw (un-mirrored) webcam frames:
// the Tasks-API label is literal — "Right" is the user's right hand. The geometric thumb
// cue in solveWristPose agrees (positive for right hands).
export function pickHand(result, pref) {
  if (!result || !result.landmarks || !result.landmarks.length) return null;
  let best = null;
  for (let i = 0; i < result.landmarks.length; i++) {
    const h = result.handedness[i][0];
    const realRight = h.categoryName === 'Right';
    if (pref === 'left' && realRight) continue;
    if (pref === 'right' && !realRight) continue;
    if (!best || h.score > best.score) {
      best = { lm: result.landmarks[i], wlm: result.worldLandmarks[i], realRight, score: h.score };
    }
  }
  return best;
}

// ---------------------------------------------------------------- Wrist pose
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/**
 * Solve the wrist pose.
 * Raw space: x right, y down, z away from camera (MediaPipe convention), in pixels.
 * Output (display / three.js space): origin at image centre, x right, y up, z toward viewer.
 *
 * Returns { pos(fn), axisArm, axisDorsal, axisLat, pxPerMeter } where axes are unit
 * vectors in display space: axisArm points from the wrist toward the fingers.
 */
export function solveWristPose(hand, W, H, mirror, flipSide) {
  const { lm, wlm, realRight } = hand;
  const P = (i) => [lm[i].x * W, lm[i].y * H, lm[i].z * W];
  const Q = (i) => [wlm[i].x, wlm[i].y, wlm[i].z];

  // Scale: compare image-space (3D, pixel units) bone lengths with metric world lengths.
  const pairs = [[0, 5], [0, 17], [5, 17], [0, 9], [0, 13], [5, 9], [9, 13], [13, 17]];
  let pxSum = 0, mSum = 0;
  for (const [a, b] of pairs) { pxSum += len(sub(P(a), P(b))); mSum += len(sub(Q(a), Q(b))); }
  const pxPerMeter = pxSum / Math.max(mSum, 1e-6);

  // Orientation from metric world landmarks (better depth than image z).
  const mcp = mul(add(add(Q(5), Q(9)), add(Q(13), Q(17))), 0.25);
  // Forearm axis: the hand's own 3D direction includes wrist flexion and MediaPipe's noisy
  // depth, which tips the watch off-centre. The forearm is held roughly parallel to the
  // screen during a try-on, so take its direction from the image and keep only a little depth.
  const mcpImg = mul(add(add(P(5), P(9)), add(P(13), P(17))), 0.25);
  const d2 = sub(mcpImg, P(0)); const l2 = Math.hypot(d2[0], d2[1]) || 1;
  const hand3 = norm(sub(mcp, Q(0)));
  const toFingers = norm([d2[0] / l2, d2[1] / l2, 0.25 * hand3[2]]);
  let palmN = norm(cross(sub(Q(5), Q(0)), sub(Q(17), Q(0))));
  // For a real right hand in raw image coords the cross product points out of the palm.
  // Geometric check: the thumb (and curled fingers) sit on the palm side of the knuckle plane.
  const thumbCue = dot(sub(mul(add(Q(2), Q(3)), 0.5), Q(0)), palmN) + 0.5 * dot(sub(mul(add(Q(8), Q(20)), 0.5), mcp), palmN);
  if (!realRight) palmN = mul(palmN, -1);
  if (flipSide) palmN = mul(palmN, -1);
  let dorsal = mul(palmN, -1);
  dorsal = norm(sub(dorsal, mul(toFingers, dot(dorsal, toFingers)))); // orthogonalise
  // MediaPipe typically reads a straight-on wrist as turned by 10-15°, which pushes the watch
  // face off-centre. Compress small turn angles toward 0 (real turns pass through unchanged).
  {
    let z0 = [0, 0, -1]; // toward the camera in raw space
    z0 = norm(sub(z0, mul(toFingers, dot(z0, toFingers))));
    const x0 = cross(toFingers, z0);
    const phi = Math.atan2(dot(dorsal, x0), dot(dorsal, z0));
    const k = Math.min(1, Math.abs(phi) / (35 * Math.PI / 180));
    const phi2 = phi * k;
    dorsal = add(mul(z0, Math.cos(phi2)), mul(x0, Math.sin(phi2)));
  }

  // Raw -> display transform: diag(m, -1, -1), m = -1 when mirrored.
  const m = mirror ? -1 : 1;
  const toDisp = (v) => [v[0] * m, -v[1], -v[2]];
  const pToDisp = (p) => [mirror ? W / 2 - p[0] : p[0] - W / 2, H / 2 - p[1], -p[2]];

  const axisArm = toDisp(toFingers);
  const axisDorsal = toDisp(dorsal);
  const axisLat = cross(axisArm, axisDorsal); // right-handed basis in display space

  // Wrist joint & MCP centre in pixels (raw), used to slide items along the arm.
  const wristPx = P(0);
  const mcpPx = mul(add(add(P(5), P(9)), add(P(13), P(17))), 0.25);
  const handLenPx = len(sub(mcpPx, wristPx));

  // Position at "along" units of hand length from the wrist toward the elbow,
  // pushed onto the wrist's centre line (landmark 0 sits near the palm surface).
  const pos = (along, wristThicknessPx = 0) => {
    const p = add(wristPx, mul(norm(sub(wristPx, mcpPx)), along * handLenPx));
    const d = pToDisp(p);
    // landmark 0 lies roughly mid-wrist already; small inward nudge toward palm keeps
    // the visible (dorsal) surface aligned with the skin edge.
    return add(d, mul(axisDorsal, -0.12 * wristThicknessPx));
  };

  // raw-pixel point on the forearm (for skin colour sampling)
  const forearmPx = (along) => add(wristPx, mul(norm(sub(wristPx, mcpPx)), along * handLenPx));
  return { pos, axisArm, axisDorsal, axisLat, pxPerMeter, handLenPx, pToDisp, P, thumbCue, forearmPx };
}
