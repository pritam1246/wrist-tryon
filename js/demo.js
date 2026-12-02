// Synthetic animated hand: produces MediaPipe-shaped results and paints a stylised
// forearm/hand into a canvas used as the "video" background. Lets the whole pipeline
// be demonstrated (and tested) without a webcam.

// Right hand, palm toward camera, fingers up. Raw MediaPipe axes (x right, y down, z away), metres.
const HAND = [
  [0, 0, 0],
  [0.022, -0.018, -0.006], [0.04, -0.035, -0.012], [0.055, -0.052, -0.016], [0.067, -0.068, -0.018],
  [0.028, -0.085, 0], [0.03, -0.12, -0.002], [0.031, -0.143, -0.003], [0.032, -0.162, -0.004],
  [0.007, -0.09, 0], [0.007, -0.128, -0.002], [0.007, -0.153, -0.003], [0.007, -0.174, -0.004],
  [-0.013, -0.086, 0], [-0.014, -0.12, -0.002], [-0.015, -0.143, -0.003], [-0.016, -0.161, -0.004],
  [-0.031, -0.078, 0], [-0.034, -0.104, -0.002], [-0.036, -0.121, -0.003], [-0.037, -0.137, -0.004],
];
const FINGERS = [[0, 1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];

export class DemoHand {
  constructor(W = 1280, H = 720) {
    this.W = W; this.H = H;
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');
    this.manualTurn = null; // optional fixed rotation for testing
    // static skin noise pattern (pores / texture)
    const n = document.createElement('canvas'); n.width = n.height = 256; const nc = n.getContext('2d');
    const img = nc.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) { const v = 128 + (Math.random() - 0.5) * 60; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 26; }
    nc.putImageData(img, 0, 0); this.noise = this.ctx.createPattern(n, 'repeat');
  }

  step(tMs) {
    const t = tMs / 1000, W = this.W, H = this.H;
    const turn = this.manualTurn ?? Math.PI + 1.05 * Math.sin(t * 0.55);  // π = back of hand to camera
    const tilt = 0.18 * Math.sin(t * 0.37);
    const pitch = 0.25 * Math.sin(t * 0.29);
    const cx = 0.5 + 0.07 * Math.sin(t * 0.21), cy = 0.6 + 0.04 * Math.sin(t * 0.33);
    const s = 2000 + 150 * Math.sin(t * 0.25); // px per metre

    const rot = ([x, y, z]) => {
      // turn about forearm (y), then pitch about x, then in-plane tilt about z
      let X = x * Math.cos(turn) + z * Math.sin(turn), Z = -x * Math.sin(turn) + z * Math.cos(turn), Y = y;
      const Y2 = Y * Math.cos(pitch) - Z * Math.sin(pitch), Z2 = Y * Math.sin(pitch) + Z * Math.cos(pitch);
      const X3 = X * Math.cos(tilt) - Y2 * Math.sin(tilt), Y3 = X * Math.sin(tilt) + Y2 * Math.cos(tilt);
      return [X3, Y3, Z2];
    };
    const world = HAND.map(rot);
    const lm = world.map(([x, y, z]) => ({ x: cx + (x * s) / W, y: cy + (y * s) / H, z: (z * s) / W }));
    const wlm = world.map(([x, y, z]) => ({ x, y: y + 0.08, z }));
    this.paint(lm, world, turn, s);
    return { landmarks: [lm], worldLandmarks: [wlm], handedness: [[{ categoryName: 'Right', score: 0.99 }]] };
  }

  paint(lm, world, turn, s) {
    const { ctx: c, W, H } = this;
    const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#3b3f4a'); bg.addColorStop(1, '#15171d');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    // window light
    const wl = c.createRadialGradient(W * 0.2, H * 0.1, 10, W * 0.2, H * 0.1, W * 0.7); wl.addColorStop(0, 'rgba(255,240,220,0.25)'); wl.addColorStop(1, 'rgba(255,240,220,0)');
    c.fillStyle = wl; c.fillRect(0, 0, W, H);

    const P = lm.map(p => [p.x * W, p.y * H]);
    const wrist = P[0];
    const mcp = [(P[5][0] + P[17][0]) / 2, (P[5][1] + P[17][1]) / 2];
    let dx = wrist[0] - mcp[0], dy = wrist[1] - mcp[1]; const L = Math.hypot(dx, dy); dx /= L; dy /= L;
    const nx = -dy, ny = dx;
    // projected wrist half-width for an ellipse turning about the arm axis
    const a = 0.029 * s, b = 0.02 * s;
    const hw = Math.sqrt((a * Math.cos(turn)) ** 2 + (b * Math.sin(turn)) ** 2);
    const far = 900;
    const skin = (x0, y0, x1, y1) => {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, '#7a4f38'); g.addColorStop(0.35, '#c99273'); g.addColorStop(0.6, '#e2b091'); g.addColorStop(1, '#8a5a40');
      return g;
    };
    const wristBase = [wrist[0] - dx * hw * 0.2, wrist[1] - dy * hw * 0.2];
    // forearm (widens toward the elbow)
    c.fillStyle = skin(wrist[0] - nx * hw * 1.4, wrist[1] - ny * hw * 1.4, wrist[0] + nx * hw * 1.4, wrist[1] + ny * hw * 1.4);
    c.beginPath();
    c.moveTo(wristBase[0] + nx * hw, wristBase[1] + ny * hw);
    c.lineTo(wristBase[0] + dx * far + nx * hw * 1.35, wristBase[1] + dy * far + ny * hw * 1.35);
    c.lineTo(wristBase[0] + dx * far - nx * hw * 1.35, wristBase[1] + dy * far - ny * hw * 1.35);
    c.lineTo(wristBase[0] - nx * hw, wristBase[1] - ny * hw);
    c.closePath(); c.fill();
    // palm
    const hull = [0, 1, 2, 5, 9, 13, 17].map(i => P[i]);
    c.beginPath(); c.moveTo(wristBase[0] + nx * hw, wristBase[1] + ny * hw);
    const cen = hull.reduce((acc, p) => [acc[0] + p[0] / hull.length, acc[1] + p[1] / hull.length], [0, 0]);
    hull.sort((p, q) => Math.atan2(p[1] - cen[1], p[0] - cen[0]) - Math.atan2(q[1] - cen[1], q[0] - cen[0]));
    c.moveTo(hull[0][0], hull[0][1]); hull.forEach(p => c.lineTo(p[0], p[1])); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = hw * 0.55; c.strokeStyle = '#cf9a7b'; c.fillStyle = '#cf9a7b'; c.fill(); c.stroke();
    // fingers
    c.lineCap = 'round';
    for (const f of FINGERS) {
      c.beginPath(); c.moveTo(P[f[0]][0], P[f[0]][1]); for (const i of f.slice(1)) c.lineTo(P[i][0], P[i][1]);
      c.lineWidth = hw * (f[0] === 0 ? 0.62 : 0.5); c.strokeStyle = '#c99273'; c.stroke();
      c.lineWidth = hw * 0.18; c.strokeStyle = 'rgba(255,225,200,0.25)'; c.stroke();
    }
    // skin texture
    c.save(); c.globalCompositeOperation = 'overlay'; c.fillStyle = this.noise;
    c.beginPath(); c.moveTo(wristBase[0] + nx * hw * 1.6, wristBase[1] + ny * hw * 1.6); c.lineTo(wristBase[0] + dx * far + nx * hw * 1.6, wristBase[1] + dy * far + ny * hw * 1.6);
    c.lineTo(wristBase[0] + dx * far - nx * hw * 1.6, wristBase[1] + dy * far - ny * hw * 1.6); c.lineTo(wristBase[0] - nx * hw * 1.6, wristBase[1] - ny * hw * 1.6); c.closePath(); c.fill();
    c.restore();
  }
}
