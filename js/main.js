import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { createHandLandmarker, LandmarkSmoother, pickHand, solveWristPose } from './tracking.js';
import { WATCHES, Watch, watchThumbnail } from './watch.js';
import { DESIGNS, loadDesign, designThumbnail, canvasFromFile, Tattoo, makeOccluder, makeShadowBand } from './tattoo.js';
import { DemoHand } from './demo.js';

const $ = (id) => document.getElementById(id);
const deg = THREE.MathUtils.degToRad;

// ------------------------------------------------------------------ state
const S = {
  mode: null,            // 'camera' | 'demo'
  W: 1280, H: 720,
  mirror: true, debug: false,
  watchOn: true, watchIdx: 0,
  tatOn: false, tatIdx: 0, tatSide: 0, inkMode: 0,
  lastSeen: 0,
};
const val = (id) => parseFloat($(id).value);

// ------------------------------------------------------------------ renderer & scene
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: false });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-640, 640, 360, -360, 1, 10000);
camera.position.z = 4000;

const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const hemi = new THREE.HemisphereLight(0xffffff, 0x404050, 1.2); scene.add(hemi);
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-0.4, 0.8, 1); scene.add(key);

// background: live video (or demo canvas)
const video = document.createElement('video'); video.playsInline = true; video.muted = true;
const demo = new DemoHand(1280, 720);
const videoTex = new THREE.VideoTexture(video); videoTex.colorSpace = THREE.SRGBColorSpace;
const demoTex = new THREE.CanvasTexture(demo.canvas); demoTex.colorSpace = THREE.SRGBColorSpace;
const bgMat = new THREE.MeshBasicMaterial({ map: demoTex, toneMapped: false, depthWrite: false });
const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bgMat); bg.position.z = -3000; bg.renderOrder = -10; scene.add(bg);

// wrist rig: local frame X lateral, Y toward fingers, Z out of the back of the wrist; units = wrist half-width
const rig = new THREE.Group(); rig.matrixAutoUpdate = false; rig.visible = false; scene.add(rig);
const occluder = makeOccluder(); rig.add(occluder);
const shadow = makeShadowBand(); rig.add(shadow);
const tattoo = new Tattoo(demoTex); rig.add(tattoo.mesh);
let watch = null;

function setSize(W, H) {
  S.W = W; S.H = H;
  renderer.setSize(W, H, false);
  camera.left = -W / 2; camera.right = W / 2; camera.top = H / 2; camera.bottom = -H / 2; camera.updateProjectionMatrix();
  bg.scale.set(S.mirror ? -W : W, H, 1);
  $('debug').width = W; $('debug').height = H;
  const db = new THREE.Vector2(); renderer.getDrawingBufferSize(db); tattoo.uniforms.uRes.value.copy(db);
  fitCanvases();
}
function fitCanvases() {
  const vp = $('viewport').getBoundingClientRect();
  const k = Math.min(vp.width / S.W, vp.height / S.H);
  for (const c of [canvas, $('debug')]) { c.style.width = `${S.W * k}px`; c.style.height = `${S.H * k}px`; c.style.aspectRatio = 'auto'; }
}
window.addEventListener('resize', fitCanvases);
setSize(1280, 720);

// ------------------------------------------------------------------ items
let watchReq = 0;
async function selectWatch(i) {
  S.watchIdx = i; const req = ++watchReq;
  document.querySelectorAll('#watchGrid .item').forEach((el, j) => el.classList.toggle('active', j === i));
  status(`Loading ${WATCHES[i].name}…`);
  let w;
  try { w = await Watch.load(WATCHES[i], envMap); }
  catch (err) { console.error(err); status(`Could not load ${WATCHES[i].name}`, 3000); return; }
  if (req !== watchReq) { w.dispose(); return; }        // a newer selection won
  if (watch) { rig.remove(watch.group); watch.dispose(); }
  watch = w;
  $('wStrapColor').value = WATCHES[i].strapColor;
  watch.setShine(val('wShine'));
  rig.add(watch.group);
  $('status').classList.add('hide');
}

const designs = DESIGNS.map(d => ({ def: d, canvas: null }));
let tatReq = 0;
async function selectTattoo(i) {
  S.tatIdx = i; const req = ++tatReq; const d = designs[i];
  document.querySelectorAll('#tatGrid .item').forEach((el, j) => el.classList.toggle('active', j === i));
  try { if (!d.canvas) d.canvas = await loadDesign(d.def); }
  catch (err) { console.error(err); status(`Could not load ${d.def.name}`, 3000); return; }
  if (req === tatReq) tattoo.setDesign(d.def, d.canvas);
}

function addGridItem(grid, img, label, onClick) {
  const el = document.createElement('div'); el.className = 'item';
  el.innerHTML = `<img alt="" src="${img}"><span>${label}</span>`;
  el.addEventListener('click', onClick); grid.appendChild(el); return el;
}
WATCHES.forEach((w, i) => {
  const el = addGridItem($('watchGrid'), 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', w.name, () => { selectWatch(i); setOn('watch', true); });
  watchThumbnail(w).then(url => { el.querySelector('img').src = url; }).catch(console.error);
});
designs.forEach((d, i) => {
  const el = addGridItem($('tatGrid'), 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', d.def.name, () => { selectTattoo(i); setOn('tat', true); });
  loadDesign(d.def).then(cv => { d.canvas = cv; el.querySelector('img').src = designThumbnail(cv); }).catch(console.error);
});
selectWatch(0); selectTattoo(0);

$('tatUpload').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const cv = await canvasFromFile(f);
    const def = { id: 'up' + designs.length, name: f.name.replace(/\.[^.]+$/, '').slice(0, 14), aspect: cv.width / cv.height, width: cv.width >= cv.height ? 1.9 : 1.6 * (cv.width / cv.height) };
    designs.push({ def, canvas: cv });
    const i = designs.length - 1;
    addGridItem($('tatGrid'), designThumbnail(cv), def.name, () => { selectTattoo(i); setOn('tat', true); });
    selectTattoo(i); setOn('tat', true);
  } catch (err) { status('Could not read that image', 2500); console.error(err); }
  e.target.value = '';
});

function setOn(which, on) {
  if (which === 'watch') { S.watchOn = on; $('watchOn').checked = on; }
  else { S.tatOn = on; $('tatOn').checked = on; }
}
$('watchOn').addEventListener('change', e => S.watchOn = e.target.checked);
$('tatOn').addEventListener('change', e => S.tatOn = e.target.checked);

// ------------------------------------------------------------------ UI wiring
const fmt = {
  wRot: v => `${v}°`, wTilt: v => `${v}°`, tRot: v => `${v}°`, tSpin: v => `${v}°`,
  wSize: v => `${Math.round(v * 100)}%`, tSize: v => `${Math.round(v * 100)}%`,
  wShine: v => `${Math.round(v * 100)}%`, wShadow: v => `${Math.round(v * 100)}%`, tOpacity: v => `${Math.round(v * 100)}%`,
  tSkin: v => `${Math.round(v * 100)}%`, tSoft: v => `${Math.round(v * 100)}%`, tLight: v => `${Math.round(v * 100)}%`,
  kSmooth: v => `${Math.round(v * 100)}%`, kResp: v => `${Math.round(v * 100)}%`, kWidth: v => `${(+v).toFixed(1)}`,
};
document.querySelectorAll('input[type=range]').forEach(r => {
  const out = r.parentElement.querySelector('output');
  const upd = () => { if (out) out.textContent = (fmt[r.id] || (v => (+v).toFixed(2)))(r.value); };
  r.addEventListener('input', upd); upd();
  r.addEventListener('dblclick', () => { r.value = r.defaultValue; r.dispatchEvent(new Event('input')); });
});
$('wShine').addEventListener('input', () => watch?.setShine(val('wShine')));
$('wStrapColor').addEventListener('input', e => watch?.setStrapColor(e.target.value));
$('wStrapReset').addEventListener('click', () => { const c = WATCHES[S.watchIdx].strapColor; $('wStrapColor').value = c; watch.setStrapColor(c); });

const segs = (id, attr, cb) => $(id).querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
  $(id).querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); cb(b.dataset[attr]);
}));
segs('tatSide', 'side', v => { S.tatSide = +v; });
segs('tatInk', 'ink', v => { S.inkMode = { orig: 0, black: 1, tint: 2 }[v]; });
$('tColor').addEventListener('input', () => { S.inkMode = 2; $('tatInk').querySelectorAll('button').forEach(x => x.classList.toggle('active', x.dataset.ink === 'tint')); });

document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
function showTab(t) {
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('active', x.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x.id === 'tab-' + t));
}

$('chkMirror').addEventListener('change', e => { S.mirror = e.target.checked; setSize(S.W, S.H); smoother.reset(); });
$('chkDebug').addEventListener('change', e => { S.debug = e.target.checked; if (!S.debug) dctx.clearRect(0, 0, S.W, S.H); });
$('btnSnap').addEventListener('click', snapshot);
$('btnMode').addEventListener('click', () => S.mode === 'camera' ? startDemo() : startCamera());
$('btnStartCam').addEventListener('click', startCamera);
$('btnStartDemo').addEventListener('click', startDemo);
$('camSelect').addEventListener('change', e => startCamera(e.target.value));
$('kConf').addEventListener('change', async () => {
  if (!landmarker) return;
  const c = val('kConf'); await landmarker.setOptions({ minHandDetectionConfidence: c, minHandPresenceConfidence: c, minTrackingConfidence: c });
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
  if (e.key === 's' || e.key === 'S') snapshot();
  else if (e.key === 'l' || e.key === 'L') { $('chkDebug').click(); }
  else if (e.key === 'Tab') {
    e.preventDefault(); const tabs = ['watch', 'tattoo', 'track'];
    const cur = tabs.findIndex(t => $('tab-' + t).classList.contains('active')); showTab(tabs[(cur + 1) % 3]);
  } else if (/^[1-9]$/.test(e.key)) {
    const i = +e.key - 1;
    if ($('tab-tattoo').classList.contains('active')) { if (i < designs.length) { selectTattoo(i); setOn('tat', true); } }
    else if (i < WATCHES.length) { selectWatch(i); setOn('watch', true); }
  }
});

var statusTimer;
function status(msg, ms = 0) {
  const el = $('status'); el.textContent = msg; el.classList.remove('hide');
  clearTimeout(statusTimer); if (ms) statusTimer = setTimeout(() => el.classList.add('hide'), ms);
}

// ------------------------------------------------------------------ sources
let landmarker = null, stream = null;
const smoother = new LandmarkSmoother();

async function ensureLandmarker() {
  if (landmarker) return landmarker;
  status('Loading hand-tracking model…');
  landmarker = await createHandLandmarker(val('kConf'));
  return landmarker;
}

async function startCamera(deviceId) {
  $('startOverlay').classList.add('hidden');
  try {
    status('Requesting camera…');
    stream?.getTracks().forEach(t => t.stop());
    stream = await navigator.mediaDevices.getUserMedia({
      video: { deviceId: typeof deviceId === 'string' && deviceId ? { exact: deviceId } : undefined, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      audio: false,
    });
    video.srcObject = stream; await video.play();
    await ensureLandmarker();
    S.mode = 'camera'; smoother.reset();
    setSize(video.videoWidth, video.videoHeight);
    bgMat.map = videoTex; bgMat.needsUpdate = true; tattoo.uniforms.uVideo.value = videoTex;
    $('btnMode').textContent = '🖐 Demo hand';
    status('Show your wrist — back of the hand toward the camera', 4000);
    listCameras(stream.getVideoTracks()[0].getSettings().deviceId);
  } catch (err) {
    console.error(err);
    status(`Camera unavailable (${err.name || err.message}). Starting demo mode.`, 5000);
    startDemo(true);
  }
}

async function listCameras(current) {
  const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  const sel = $('camSelect'); sel.innerHTML = '';
  devs.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || `Camera ${i + 1}`; if (d.deviceId === current) o.selected = true; sel.appendChild(o); });
}

function startDemo(keepStatus) {
  $('startOverlay').classList.add('hidden');
  stream?.getTracks().forEach(t => t.stop()); stream = null;
  S.mode = 'demo'; smoother.reset();
  setSize(demo.W, demo.H);
  bgMat.map = demoTex; bgMat.needsUpdate = true; tattoo.uniforms.uVideo.value = demoTex;
  $('btnMode').textContent = '🎥 Camera';
  if (keepStatus !== true) status('Demo mode: synthetic hand (no camera needed)', 3000);
}

// ------------------------------------------------------------------ light estimation
const probe = document.createElement('canvas'); probe.width = 32; probe.height = 18;
const pctx = probe.getContext('2d', { willReadFrequently: true });
let sceneLum = 0.45, frame = 0;
function estimateLight(src) {
  try {
    pctx.drawImage(src, 0, 0, 32, 18);
    const d = pctx.getImageData(0, 0, 32, 18).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; r /= n * 255; g /= n * 255; b /= n * 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sceneLum += (lum - sceneLum) * 0.2;
    const m = Math.max(r, g, b, 1e-3);
    hemi.color.setRGB(0.6 + 0.4 * r / m, 0.6 + 0.4 * g / m, 0.6 + 0.4 * b / m);
  } catch { /* video not ready */ }
}

// Reference skin colour, sampled on the forearm centre line; the tattoo shader only inks
// pixels whose chroma matches it, so designs never spill past the arm onto the background.
const skinProbe = document.createElement('canvas'); skinProbe.width = skinProbe.height = 4;
const sctx = skinProbe.getContext('2d', { willReadFrequently: true });
const skinRef = new THREE.Color(0.6, 0.38, 0.28); let skinInit = false;
function sampleSkin(src, pose) {
  try {
    const r = pose.handLenPx * 0.08; let R = 0, G = 0, B = 0, n = 0;
    for (const along of [0.3, 0.6, 0.9]) {
      const p = pose.forearmPx(along);
      sctx.drawImage(src, p[0] - r, p[1] - r, 2 * r, 2 * r, 0, 0, 4, 4);
      const d = sctx.getImageData(0, 0, 4, 4).data;
      for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
    }
    const lin = (v) => Math.pow(v / n / 255, 2.2);
    const c = new THREE.Color(lin(R), lin(G), lin(B));
    if (!skinInit) { skinRef.copy(c); skinInit = true; } else skinRef.lerp(c, 0.15);
    tattoo.uniforms.uSkinRef.value.copy(skinRef);
  } catch { /* source not ready */ }
}

// ------------------------------------------------------------------ arm silhouette fit
// The hand landmarks say where the wrist is, but not how wide the real arm is or where its
// centre line lies (landmark 0 sits near the palm edge). So we cast scanlines across the
// forearm in a low-res copy of the frame, find where skin stops on both sides, and fit the
// cylinder's width and centre to those real edges.
const SEG_W = 320;
const segCv = document.createElement('canvas');
const segCtx = segCv.getContext('2d', { willReadFrequently: true });
const fit = { scale: 1, offX: 0, offY: 0, ok: false, lines: [] };

function modelHalfWidthPx(pose, halfW, thick, n2) {
  // projected half-extent of the elliptical cross-section along raw image direction n2
  const m = S.mirror ? -1 : 1, nd = [m * n2[0], -n2[1]];
  const X = pose.axisLat, Z = pose.axisDorsal;
  const a = X[0] * nd[0] + X[1] * nd[1], b = Z[0] * nd[0] + Z[1] * nd[1];
  return halfW * Math.hypot(a, thick * b);
}

function measureArm(src, pose, halfW, thick) {
  const sx = SEG_W / S.W, SH = Math.round(S.H * sx);
  if (segCv.width !== SEG_W || segCv.height !== SH) { segCv.width = SEG_W; segCv.height = SH; }
  let img;
  try { segCtx.drawImage(src, 0, 0, SEG_W, SH); img = segCtx.getImageData(0, 0, SEG_W, SH).data; } catch { return; }
  const wr = pose.P(0), mc = pose.forearmPx(-1);           // forearmPx(-1) = knuckle centre
  let ux = mc[0] - wr[0], uy = mc[1] - wr[1]; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  const n2 = [-uy, ux];
  const hwModel = modelHalfWidthPx(pose, halfW, thick, n2);
  const px = (x, y) => {
    const X = Math.round(x * sx), Y = Math.round(y * sx);
    if (X < 0 || Y < 0 || X >= SEG_W || Y >= SH) return null;
    const i = (Y * SEG_W + X) * 4; return [img[i], img[i + 1], img[i + 2]];
  };
  const chroma = (c) => { const s = c[0] + c[1] + c[2] + 1; return [c[0] / s, c[1] / s, s]; };
  const res = []; fit.lines = [];
  const base = val('wPos');
  for (const along of [base - 0.1, base, base + 0.1, base + 0.2]) {
    const o = pose.forearmPx(along);
    // reference colour from the middle of the scanline
    let rr = 0, gg = 0, ss = 0, k = 0;
    for (let t = -0.3; t <= 0.3; t += 0.1) { const c = px(o[0] + n2[0] * t * hwModel, o[1] + n2[1] * t * hwModel); if (c) { const q = chroma(c); rr += q[0]; gg += q[1]; ss += q[2]; k++; } }
    if (k < 4) continue; rr /= k; gg /= k; ss /= k;
    const step = Math.max(1 / sx, 1), maxD = 2.4 * hwModel;
    const edge = (dir) => {
      let miss = 0;
      for (let d = 0.3 * hwModel; d < maxD; d += step) {
        const c = px(o[0] + n2[0] * d * dir, o[1] + n2[1] * d * dir);
        if (!c) return null;
        const q = chroma(c), lr = q[2] / ss;
        const skin = Math.hypot(q[0] - rr, q[1] - gg) < 0.04 && lr > 0.3 && lr < 2.3;
        if (skin) miss = 0; else if (++miss >= 3) return d - (miss - 1) * step;
      }
      return null;
    };
    const dp = edge(1), dn = edge(-1);
    if (dp == null || dn == null) continue;
    const hw = (dp + dn) / 2, c = (dp - dn) / 2;
    if (hw < 0.5 * hwModel || hw > 2 * hwModel) continue;
    res.push({ hw, c });
    fit.lines.push([o[0] - n2[0] * dn, o[1] - n2[1] * dn, o[0] + n2[0] * dp, o[1] + n2[1] * dp]);
  }
  if (res.length < 2) { fit.ok = false; fit.scale += (1 - fit.scale) * 0.02; fit.offX *= 0.98; fit.offY *= 0.98; return; }
  res.sort((a, b) => a.hw - b.hw);
  const mid = res[Math.floor(res.length / 2)];
  const ratio = THREE.MathUtils.clamp(mid.hw / hwModel, 0.65, 1.6);
  const m = S.mirror ? -1 : 1;
  const ox = m * n2[0] * mid.c, oy = -n2[1] * mid.c;     // display-space centre correction
  const a = fit.ok ? 0.25 : 0.6;
  fit.scale += (ratio - fit.scale) * a; fit.offX += (ox - fit.offX) * a; fit.offY += (oy - fit.offY) * a; fit.ok = true;
}

// ------------------------------------------------------------------ frame loop
const dctx = $('debug').getContext('2d');
const M = new THREE.Matrix4();
let lastVideoTime = -1, fpsT = performance.now(), fpsN = 0, lastResult = null;

function loop(now) {
  requestAnimationFrame(loop);
  if (!S.mode) { renderer.render(scene, camera); return; }

  // 1) detect
  let result = null;
  if (S.mode === 'demo') {
    result = demo.step(now); demoTex.needsUpdate = true;
  } else if (landmarker && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    result = landmarker.detectForVideo(video, now);
    lastResult = result;
  } else result = lastResult;

  if (++frame % 6 === 0 && $('wAutoLight').checked) estimateLight(S.mode === 'demo' ? demo.canvas : video);
  const k = $('wAutoLight').checked ? THREE.MathUtils.clamp(sceneLum / 0.5, 0.45, 1.1) : 1;
  hemi.intensity = 0.9 * k; key.intensity = 1.3 * k;
  watch?.setEnvIntensity(k);

  // 2) pose
  const hand = pickHand(result, $('kHand').value);
  if (hand) {
    smoother.configure(val('kSmooth'), val('kResp'));
    const f = smoother.apply(hand.lm, hand.wlm, now);
    const pose = solveWristPose({ ...f, realRight: hand.realRight }, S.W, S.H, S.mirror, $('kFlipSide').checked);
    window.__wristar.last = { label: result.handedness?.[0]?.[0]?.categoryName, realRight: hand.realRight, thumbCue: pose.thumbCue };
    window.__wristar.pose = pose;
    updateRig(pose);
    if (frame % 5 === 0) sampleSkin(S.mode === 'demo' ? demo.canvas : video, pose);
    S.lastSeen = now;
    if (S.debug) drawDebug(f.lm, pose); else if (frame % 30 === 0) dctx.clearRect(0, 0, S.W, S.H);
  }
  const visible = now - S.lastSeen < 250;
  rig.visible = visible;
  if (!visible) { smoother.reset(); if (S.debug) dctx.clearRect(0, 0, S.W, S.H); }
  const pill = $('trackState'); pill.textContent = visible ? (hand?.realRight ? 'right hand' : 'left hand') : 'no hand';
  pill.className = 'pill ' + (visible ? 'on' : 'off');

  // 3) render
  watch?.tick(new Date());
  renderer.render(scene, camera);

  fpsN++; if (now - fpsT > 500) { $('fps').textContent = `${Math.round((fpsN * 1000) / (now - fpsT))} fps`; fpsT = now; fpsN = 0; }
}

function updateRig(pose) {
  const thick = val('kThick');
  const halfW0 = (val('kWidth') / 200) * pose.pxPerMeter;  // wrist half-width in px (from slider)
  const auto = $('kAutoFit')?.checked ?? true;
  if (auto && frame % 2 === 0) measureArm(S.mode === 'demo' ? demo.canvas : video, pose, halfW0, thick);
  const halfW = halfW0 * (auto ? fit.scale : 1);
  const X = pose.axisLat, Y = pose.axisArm, Z = pose.axisDorsal;
  let o = pose.pos(0, halfW * thick * 2);
  if (auto && fit.ok) {
    // centre on the measured arm silhouette instead of the landmark line
    const w0 = pose.pToDisp(pose.P(0));
    o = [w0[0] + fit.offX, w0[1] + fit.offY, o[2]];
  }
  M.set(
    X[0] * halfW, Y[0] * halfW, Z[0] * halfW, o[0],
    X[1] * halfW, Y[1] * halfW, Z[1] * halfW, o[1],
    X[2] * halfW, Y[2] * halfW, Z[2] * halfW, o[2],
    0, 0, 0, 1);
  rig.matrix.copy(M); rig.matrixWorldNeedsUpdate = true;
  const along2local = pose.handLenPx / halfW;     // "hand lengths" -> local units

  occluder.material.uniforms.uB.value = thick;
  occluder.material.uniforms.uY0.value = -3.5 * along2local;

  // watch
  if (watch) {
    watch.group.visible = S.watchOn;
    shadow.visible = S.watchOn;
    const snug = val('wSnug'), wsize = val('wSize');
    const y = -val('wPos') * along2local;
    watch.group.position.set(0, y, 0);
    watch.group.rotation.set(deg(val('wTilt')), deg(val('wRot')), 0, 'YXZ');
    // crown toward the fingers on the left wrist, toward the elbow on the right (as worn)
    const thumb = sub3(pose.pToDisp(pose.P(5)), pose.pToDisp(pose.P(17)));
    watch.place({ thick, snug, size: wsize, flip: dot3(thumb, X) >= 0 });
    // contact shadow follows strap
    shadow.position.y = y; shadow.rotation.set(deg(val('wTilt')), deg(val('wRot')), 0, 'YXZ');
    const su = shadow.material.uniforms; su.uB.value = thick; su.uStrap.value = watch.strapW; su.uW.value = watch.strapW + 0.6; su.uStrength.value = val('wShadow');
  }

  // tattoo
  tattoo.mesh.visible = S.tatOn;
  if (S.tatOn) {
    tattoo.layout({ thick, theta: deg(S.tatSide + val('tRot')), y: -val('tPos') * along2local, size: val('tSize'), spin: deg(val('tSpin')) });
    const U = tattoo.uniforms;
    U.uMirror.value = S.mirror ? 1 : 0; U.uFlip.value = $('tFlip').checked ? 1 : 0;
    U.uOpacity.value = val('tOpacity'); U.uSkinDetail.value = val('tSkin'); U.uSoft.value = val('tSoft'); U.uLight.value = val('tLight');
    U.uInkMode.value = S.inkMode; U.uSkinMask.value = $('tMask').checked ? 1 : 0; U.uInk.value.set($('tColor').value);
  }
}
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
function drawDebug(lm, pose) {
  const W = S.W, H = S.H; dctx.clearRect(0, 0, W, H);
  const px = (p) => [S.mirror ? (1 - p.x) * W : p.x * W, p.y * H];
  dctx.lineWidth = 2; dctx.strokeStyle = 'rgba(120,220,255,0.8)';
  for (const [a, b] of BONES) { const A = px(lm[a]), B = px(lm[b]); dctx.beginPath(); dctx.moveTo(A[0], A[1]); dctx.lineTo(B[0], B[1]); dctx.stroke(); }
  dctx.fillStyle = '#fff'; lm.forEach(p => { const [x, y] = px(p); dctx.beginPath(); dctx.arc(x, y, 3.5, 0, Math.PI * 2); dctx.fill(); });
  // pose axes at wrist
  const o = pose.pos(0); const ox = o[0] + W / 2, oy = H / 2 - o[1]; const L = 70;
  dctx.strokeStyle = '#ffd24a'; dctx.lineWidth = 2;
  for (const [x0, y0, x1, y1] of fit.lines) {
    const a = S.mirror ? W - x0 : x0, b = S.mirror ? W - x1 : x1;
    dctx.beginPath(); dctx.moveTo(a, y0); dctx.lineTo(b, y1); dctx.stroke();
    dctx.fillStyle = '#ffd24a'; [[a, y0], [b, y1]].forEach(([x, y]) => { dctx.beginPath(); dctx.arc(x, y, 4, 0, 7); dctx.fill(); });
  }
  [[pose.axisLat, '#ff5a5a', 'lat'], [pose.axisArm, '#5aff8c', 'arm'], [pose.axisDorsal, '#5aa0ff', 'back']].forEach(([v, c, n]) => {
    dctx.strokeStyle = c; dctx.lineWidth = 3; dctx.beginPath(); dctx.moveTo(ox, oy); dctx.lineTo(ox + v[0] * L, oy - v[1] * L); dctx.stroke();
    dctx.fillStyle = c; dctx.font = '12px sans-serif'; dctx.fillText(n, ox + v[0] * L + 4, oy - v[1] * L);
  });
}

function snapshot() {
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a'); a.href = url; a.download = `wristar-${new Date().toISOString().replace(/[:.]/g, '-')}.png`; a.click();
  status('Snapshot saved to Downloads', 2000);
}

requestAnimationFrame(loop);
status('Choose camera or demo mode', 0);

// URL shortcuts, e.g. index.html?demo&tattoo=2&watch=1&turn=180&debug
const q = new URLSearchParams(location.search);
if (q.has('demo')) startDemo();
if (q.has('watch')) selectWatch(+q.get('watch') || 0);
if (q.get('watch') === 'off') setOn('watch', false);
if (q.has('tattoo')) { selectTattoo(+q.get('tattoo') || 0); setOn('tat', true); }
if (q.has('side')) S.tatSide = +q.get('side');
if (q.has('turn')) demo.manualTurn = deg(+q.get('turn'));
if (q.has('debug')) $('chkDebug').click();
// expose for debugging / testing
window.__wristar = { fit, S, demo, watch: () => watch, tattoo, rig, skinRef };
