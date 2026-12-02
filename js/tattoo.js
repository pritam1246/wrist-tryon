// Tattoo designs (procedurally drawn) + a skin-blending shader that wraps the design
// around the elliptical wrist/forearm surface.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const INK = '#111318';

// ------------------------------------------------------------------ designs
// Each design: draw(ctx, w, h). Canvas alpha = ink coverage, rgb = ink colour.
// `width` is the default physical width in wrist half-width units (~3 cm).
export const DESIGNS = [
  { id: 'mandala', name: 'Mandala', aspect: 1, width: 1.7, draw: drawMandala },
  { id: 'rose', name: 'Rose', aspect: 0.85, width: 1.6, draw: drawRose },
  { id: 'tribal', name: 'Tribal Band', aspect: 4, width: 5.4, draw: drawTribal },
  { id: 'script', name: 'Script', aspect: 3, width: 2.6, draw: drawScript },
  { id: 'compass', name: 'Compass', aspect: 1, width: 1.6, draw: drawCompass },
  { id: 'butterfly', name: 'Butterfly', aspect: 1.25, width: 1.7, draw: drawButterfly },
  { id: 'lotus', name: 'Lotus', aspect: 1.4, width: 1.9, draw: drawLotus },
  { id: 'pulse', name: 'Heartbeat', aspect: 3.2, width: 2.9, draw: drawPulse },
];

function drawMandala(c, w, h) {
  c.translate(w / 2, h / 2); const R = w * 0.47;
  c.strokeStyle = INK; c.fillStyle = INK; c.lineCap = 'round';
  const petals = (n, r0, r1, wid, fill) => {
    for (let i = 0; i < n; i++) {
      c.save(); c.rotate((i / n) * TAU); c.beginPath(); c.moveTo(0, -r0);
      c.quadraticCurveTo(wid, -(r0 + r1) / 2, 0, -r1); c.quadraticCurveTo(-wid, -(r0 + r1) / 2, 0, -r0);
      fill ? c.fill() : c.stroke(); c.restore();
    }
  };
  c.lineWidth = w * 0.013;
  c.beginPath(); c.arc(0, 0, R * 0.1, 0, TAU); c.fill();
  c.beginPath(); c.arc(0, 0, R * 0.18, 0, TAU); c.stroke();
  petals(8, R * 0.18, R * 0.42, R * 0.12, false);
  petals(8, R * 0.22, R * 0.36, R * 0.04, true);
  c.save(); c.rotate(TAU / 16); petals(8, R * 0.3, R * 0.6, R * 0.16, false); c.restore();
  c.beginPath(); c.arc(0, 0, R * 0.64, 0, TAU); c.stroke();
  for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; c.beginPath(); c.arc(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7, R * 0.025, 0, TAU); c.fill(); }
  petals(16, R * 0.76, R * 0.98, R * 0.09, false);
  petals(16, R * 0.8, R * 0.9, R * 0.03, true);
  c.lineWidth = w * 0.004;
  for (let i = 0; i < 64; i++) { c.save(); c.rotate((i / 64) * TAU); c.beginPath(); c.moveTo(0, -R * 0.66); c.lineTo(0, -R * 0.74); c.stroke(); c.restore(); }
}

function drawRose(c, w, h) {
  c.translate(w / 2, h * 0.4); const R = w * 0.26;
  // leaves
  const leaf = (x, y, a, s) => {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
    const g = c.createLinearGradient(0, 0, R * 1.2, 0); g.addColorStop(0, '#1f5a2a'); g.addColorStop(1, '#3d8c3c');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(R * 0.6, -R * 0.45, R * 1.25, 0); c.quadraticCurveTo(R * 0.6, R * 0.45, 0, 0); c.fill();
    c.strokeStyle = INK; c.lineWidth = w * 0.006; c.stroke();
    c.beginPath(); c.moveTo(0, 0); c.lineTo(R * 1.1, 0); c.lineWidth = w * 0.003; c.stroke(); c.restore();
  };
  c.strokeStyle = INK; c.lineWidth = w * 0.012; c.beginPath(); c.moveTo(0, R * 0.6); c.bezierCurveTo(R * 0.2, R * 1.6, -R * 0.3, R * 2.2, R * 0.1, R * 2.75); c.stroke();
  leaf(R * 0.05, R * 1.35, -0.5, 0.9); leaf(-R * 0.05, R * 1.9, Math.PI + 0.5, 0.8);
  // bloom
  const g = c.createRadialGradient(-R * 0.2, -R * 0.2, R * 0.1, 0, 0, R * 1.1);
  g.addColorStop(0, '#e2304a'); g.addColorStop(1, '#8a0f22');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = w * 0.009; c.lineCap = 'round';
  // outer petals
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3; c.save(); c.rotate(a);
    c.beginPath(); c.arc(0, -R * 0.35, R * 0.68, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); c.restore();
  }
  // spiral centre
  c.beginPath();
  for (let t = 0; t < 4.2 * Math.PI; t += 0.05) { const r = R * 0.06 + t * R * 0.045; const x = Math.cos(t) * r, y = Math.sin(t) * r * 0.85; t === 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
  c.stroke();
  c.beginPath(); c.arc(0, 0, R, 0, TAU); c.lineWidth = w * 0.012; c.stroke();
  // shading dots
  c.fillStyle = 'rgba(10,10,14,0.55)';
  for (let i = 0; i < 220; i++) { const a = Math.random() * TAU, r = R * (0.75 + Math.random() * 0.24); c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, w * 0.0025, 0, TAU); c.fill(); }
}

function drawTribal(c, w, h) {
  c.fillStyle = INK; const n = 6, seg = w / n;
  for (let i = 0; i < n; i++) {
    const x = i * seg;
    c.beginPath();
    c.moveTo(x, h * 0.5);
    c.bezierCurveTo(x + seg * 0.25, h * 0.05, x + seg * 0.7, h * 0.05, x + seg, h * 0.3);
    c.bezierCurveTo(x + seg * 0.7, h * 0.22, x + seg * 0.4, h * 0.3, x + seg * 0.32, h * 0.5);
    c.bezierCurveTo(x + seg * 0.4, h * 0.7, x + seg * 0.7, h * 0.78, x + seg, h * 0.7);
    c.bezierCurveTo(x + seg * 0.7, h * 0.95, x + seg * 0.25, h * 0.95, x, h * 0.5);
    c.fill();
    // inner spike
    c.beginPath(); c.moveTo(x + seg * 0.45, h * 0.5); c.quadraticCurveTo(x + seg * 0.75, h * 0.42, x + seg * 1.02, h * 0.5);
    c.quadraticCurveTo(x + seg * 0.75, h * 0.58, x + seg * 0.45, h * 0.5); c.fill();
  }
  c.fillRect(0, h * 0.02, w, h * 0.04); c.fillRect(0, h * 0.94, w, h * 0.04);
}

function drawScript(c, w, h) {
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `${h * 0.52}px "Snell Roundhand", "Brush Script MT", "Apple Chancery", cursive`;
  c.fillText('Carpe Diem', w / 2, h * 0.48);
  c.strokeStyle = INK; c.lineWidth = h * 0.012; c.beginPath();
  c.moveTo(w * 0.12, h * 0.86); c.bezierCurveTo(w * 0.4, h * 0.76, w * 0.6, h * 0.96, w * 0.88, h * 0.84); c.stroke();
}

function drawCompass(c, w, h) {
  c.translate(w / 2, h / 2); const R = w * 0.46;
  c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = w * 0.01;
  c.beginPath(); c.arc(0, 0, R * 0.98, 0, TAU); c.stroke();
  c.beginPath(); c.arc(0, 0, R * 0.86, 0, TAU); c.stroke();
  c.lineWidth = w * 0.004;
  for (let i = 0; i < 72; i++) { c.save(); c.rotate((i / 72) * TAU); c.beginPath(); c.moveTo(0, -R * 0.86); c.lineTo(0, -R * (i % 9 === 0 ? 0.76 : 0.81)); c.stroke(); c.restore(); }
  const star = (n, r1, r2, half) => {
    for (let i = 0; i < n; i++) {
      c.save(); c.rotate((i / n) * TAU);
      c.beginPath(); c.moveTo(0, -r1); c.lineTo(r2, 0); c.lineTo(0, 0); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(0, -r1); c.lineTo(-r2, 0); c.lineTo(0, 0); c.closePath(); half ? c.stroke() : c.fill(); c.restore();
    }
  };
  c.lineWidth = w * 0.005;
  c.save(); c.rotate(TAU / 8); star(4, R * 0.5, R * 0.08, true); c.restore();
  star(4, R * 0.74, R * 0.12, true);
  c.beginPath(); c.arc(0, 0, R * 0.06, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.stroke();
  c.fillStyle = INK; c.font = `700 ${R * 0.2}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('N', 0, -R * 0.66 - R * 0.28 + R * 0.06);
}

function drawButterfly(c, w, h) {
  c.translate(w / 2, h / 2); const S = h * 0.45;
  const wing = (flip) => {
    c.save(); c.scale(flip, 1);
    const g = c.createRadialGradient(S * 0.5, -S * 0.3, S * 0.05, S * 0.5, -S * 0.3, S);
    g.addColorStop(0, '#5fd3ff'); g.addColorStop(0.6, '#1b5fbf'); g.addColorStop(1, '#0b1f4a');
    c.fillStyle = g; c.strokeStyle = INK; c.lineWidth = w * 0.008;
    c.beginPath(); c.moveTo(0, -S * 0.1); c.bezierCurveTo(S * 0.3, -S * 1.05, S * 1.25, -S * 1.0, S * 1.05, -S * 0.25);
    c.bezierCurveTo(S * 0.95, 0, S * 0.4, 0.02 * S, 0, 0); c.fill(); c.stroke();
    const g2 = c.createRadialGradient(S * 0.4, S * 0.4, S * 0.05, S * 0.4, S * 0.4, S * 0.7);
    g2.addColorStop(0, '#5fd3ff'); g2.addColorStop(1, '#0d2c66'); c.fillStyle = g2;
    c.beginPath(); c.moveTo(0, S * 0.02); c.bezierCurveTo(S * 0.7, S * 0.05, S * 0.95, S * 0.55, S * 0.55, S * 0.85);
    c.bezierCurveTo(S * 0.3, S * 1.0, S * 0.1, S * 0.6, 0, S * 0.15); c.fill(); c.stroke();
    c.fillStyle = INK;
    for (const [x, y, r] of [[0.85, -0.55, 0.07], [0.65, -0.72, 0.05], [0.95, -0.35, 0.04], [0.5, 0.6, 0.06]]) { c.beginPath(); c.arc(x * S, y * S, r * S, 0, TAU); c.fill(); }
    c.lineWidth = w * 0.004; c.beginPath(); c.moveTo(0, -S * 0.05); c.quadraticCurveTo(S * 0.5, -S * 0.4, S * 0.9, -S * 0.5); c.stroke();
    c.restore();
  };
  wing(1); wing(-1);
  c.fillStyle = INK; c.beginPath(); c.ellipse(0, S * 0.05, S * 0.06, S * 0.45, 0, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = w * 0.005;
  for (const s of [1, -1]) { c.beginPath(); c.moveTo(0, -S * 0.35); c.quadraticCurveTo(s * S * 0.15, -S * 0.8, s * S * 0.3, -S * 0.9); c.stroke(); }
}

function drawLotus(c, w, h) {
  c.translate(w / 2, h * 0.62); const S = h * 0.5;
  c.strokeStyle = INK; c.lineWidth = w * 0.006; c.lineJoin = 'round';
  const petal = (a, len, wid, col) => {
    c.save(); c.rotate(a); c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(wid, -len * 0.3, wid * 0.6, -len * 0.8, 0, -len); c.bezierCurveTo(-wid * 0.6, -len * 0.8, -wid, -len * 0.3, 0, 0);
    c.fillStyle = col; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, -len * 0.15); c.lineTo(0, -len * 0.8); c.lineWidth = w * 0.003; c.stroke(); c.restore();
  };
  const angs = [-1.25, 1.25, -0.85, 0.85, -0.42, 0.42, 0];
  angs.forEach((a, i) => petal(a, S * (i === 6 ? 1.15 : 0.85 + 0.1 * (i >> 1)), S * 0.32, i === 6 ? '#c66bd6' : i > 3 ? '#a24fbf' : '#7a3196'));
  c.beginPath(); c.moveTo(-S * 1.3, S * 0.08); c.quadraticCurveTo(0, S * 0.3, S * 1.3, S * 0.08); c.lineWidth = w * 0.007; c.stroke();
  c.fillStyle = INK; for (let i = -4; i <= 4; i++) { c.beginPath(); c.arc(i * S * 0.24, S * 0.32 + Math.abs(i) * -S * 0.025, S * 0.03, 0, TAU); c.fill(); }
}

function drawPulse(c, w, h) {
  c.strokeStyle = INK; c.lineWidth = h * 0.05; c.lineJoin = 'round'; c.lineCap = 'round';
  const y = h * 0.55; c.beginPath(); c.moveTo(w * 0.03, y); c.lineTo(w * 0.3, y); c.lineTo(w * 0.34, y - h * 0.18); c.lineTo(w * 0.38, y + h * 0.3);
  c.lineTo(w * 0.43, y - h * 0.42); c.lineTo(w * 0.47, y + h * 0.08); c.lineTo(w * 0.5, y); c.lineTo(w * 0.6, y); c.stroke();
  // heart
  c.save(); c.translate(w * 0.7, y - h * 0.02); const s = h * 0.33;
  c.fillStyle = '#c4162a';
  c.beginPath(); c.moveTo(0, s * 0.35); c.bezierCurveTo(-s * 1.1, -s * 0.35, -s * 0.5, -s * 1.1, 0, -s * 0.5);
  c.bezierCurveTo(s * 0.5, -s * 1.1, s * 1.1, -s * 0.35, 0, s * 0.35); c.fill(); c.lineWidth = h * 0.035; c.stroke(); c.restore();
  c.beginPath(); c.moveTo(w * 0.8, y); c.lineTo(w * 0.97, y); c.stroke();
}

export function designCanvas(def) {
  const base = 1024;
  const w = def.aspect >= 1 ? base * Math.min(def.aspect, 2) : base * def.aspect;
  const h = def.aspect >= 1 ? w / def.aspect : base;
  const cv = document.createElement('canvas'); cv.width = Math.round(w); cv.height = Math.round(h);
  const c = cv.getContext('2d'); def.draw(c, cv.width, cv.height);
  return cv;
}

export function designThumbnail(cv) {
  const S = 160; const t = document.createElement('canvas'); t.width = t.height = S; const c = t.getContext('2d');
  const g = c.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S * 0.7); g.addColorStop(0, '#e8bf9f'); g.addColorStop(1, '#b98663');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  const k = Math.min((S * 0.86) / cv.width, (S * 0.86) / cv.height);
  c.globalAlpha = 0.92; c.drawImage(cv, (S - cv.width * k) / 2, (S - cv.height * k) / 2, cv.width * k, cv.height * k);
  return t.toDataURL();
}

/** Turn an uploaded image into an ink canvas. Opaque images: dark = ink, light = skin. */
export async function canvasFromFile(file) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const max = 1024, k = Math.min(1, max / Math.max(img.naturalWidth || max, img.naturalHeight || max));
  const cv = document.createElement('canvas'); cv.width = Math.round((img.naturalWidth || max) * k); cv.height = Math.round((img.naturalHeight || max) * k);
  const c = cv.getContext('2d'); c.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
  const data = c.getImageData(0, 0, cv.width, cv.height); const d = data.data;
  let transparent = 0; for (let i = 3; i < d.length; i += 16) if (d[i] < 250) transparent++;
  if (transparent < (d.length / 16) * 0.02) {
    for (let i = 0; i < d.length; i += 4) {
      const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      const a = Math.min(1, Math.max(0, (0.92 - l) / 0.75));
      d[i + 3] = Math.round(a * 255);
    }
    c.putImageData(data, 0, 0);
  }
  return cv;
}

// ------------------------------------------------------------------ shader
const vert = /* glsl */`
uniform float uA, uB, uThetaC, uSpan, uLen, uYc, uTaper, uLift;
varying vec2 vSurf;      // (arc length from centre line, y offset) in wrist units
varying vec3 vNormalV;   // view-space normal
float rad(float y) { return 1.0 + uTaper * max(-y, 0.0); }
void main() {
  float th = uThetaC + (uv.x - 0.5) * uSpan;
  float y = uYc + (uv.y - 0.5) * uLen;
  float k = rad(y) * uLift;
  float a = uA * k, b = uB * k;
  vec3 p = vec3(a * sin(th), y, b * cos(th));
  vec3 n = normalize(vec3(b * sin(th), 0.0, a * cos(th)));
  // arc length from uThetaC to th (numerical integration)
  float s = 0.0; const int N = 24;
  for (int i = 0; i < N; i++) {
    float t = uThetaC + (th - uThetaC) * (float(i) + 0.5) / float(N);
    s += sqrt(a * a * cos(t) * cos(t) + b * b * sin(t) * sin(t));
  }
  s *= (th - uThetaC) / float(N);
  vSurf = vec2(s, y - uYc);
  vNormalV = normalize(normalMatrix * n);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const frag = /* glsl */`
uniform sampler2D uDesign, uVideo;
uniform vec2 uRes, uDesignSize;
uniform float uMirror, uSpin, uFlip, uOpacity, uSkinDetail, uSoft, uLight, uInkMode;
uniform vec3 uInk, uSkinRef;
uniform float uSkinMask;
varying vec2 vSurf;
varying vec3 vNormalV;
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 skinAt(vec2 s) { return texture2D(uVideo, vec2(uMirror > 0.5 ? 1.0 - s.x : s.x, s.y)).rgb; }
void main() {
  // design coordinates
  float cs = cos(uSpin), sn = sin(uSpin);
  vec2 p = mat2(cs, sn, -sn, cs) * vSurf;
  vec2 uv = p / uDesignSize + 0.5;
  if (uFlip > 0.5) uv.x = 1.0 - uv.x;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
  vec4 d = texture2D(uDesign, uv, uSoft * 3.5);
  // "healed" ink spreads slightly: soften coverage edges
  float cover = smoothstep(0.02, 0.6 - 0.25 * uSoft, d.a);
  if (cover < 0.003) discard;

  // live skin under this fragment + a small neighbourhood for texture/highlights
  vec2 s = gl_FragCoord.xy / uRes;
  vec2 px = 1.0 / uRes * 2.0;
  vec3 skin = skinAt(s);
  float l = luma(skin);
  float lb = 0.0;
  lb += luma(skinAt(s + vec2( px.x, 0.0))); lb += luma(skinAt(s + vec2(-px.x, 0.0)));
  lb += luma(skinAt(s + vec2(0.0,  px.y))); lb += luma(skinAt(s + vec2(0.0, -px.y)));
  lb += luma(skinAt(s + px)); lb += luma(skinAt(s - px));
  lb += luma(skinAt(s + vec2(px.x, -px.y))); lb += luma(skinAt(s + vec2(-px.x, px.y)));
  lb /= 8.0;
  float detail = l - lb;

  // ink colour
  vec3 ink = d.rgb;
  if (uInkMode > 0.5 && uInkMode < 1.5) ink = vec3(0.035, 0.04, 0.055);          // black (slightly blue, like real carbon ink)
  if (uInkMode > 1.5) ink = uInk * mix(0.35, 1.0, clamp(luma(ink) * 3.0, 0.0, 1.0)); // custom tint keeps dark lines darker
  ink = mix(ink, vec3(luma(ink)), 0.12 + 0.2 * uSoft);                              // ink under skin desaturates
  ink = max(ink, vec3(0.06));                                                       // never pure black: skin scatters light

  // ink sits *under* the epidermis: multiply into live skin colour (keeps lighting & shadows)
  // brightness comes from the skin (shading, shadows); only part of the skin's hue tints the ink
  vec3 skinTint = skin / max(l, 1e-3);
  vec3 lit = ink * l * 1.9 * mix(vec3(1.0), skinTint, 0.35);
  vec3 flatCol = ink * 0.35;
  vec3 col = mix(flatCol, lit, uLight);
  // pores, creases and specular highlights stay visible on top of the ink
  col += detail * (0.6 + 1.6 * uSkinDetail) * uSkinDetail;
  col += skin * smoothstep(0.45, 0.9, l) * 0.35 * uSkinDetail;

  // fade where the surface turns away (grazing angles) — sells the wrap-around
  float facing = clamp(vNormalV.z, 0.0, 1.0);
  float fade = smoothstep(0.04, 0.35, facing);
  // skin mask: compare chromaticity with the sampled forearm skin colour
  // judge a ~12px neighbourhood, not single pixels (hair strands vs pale skin between them)
  vec2 q = 6.0 / uRes;
  vec3 area = skin + skinAt(s + vec2(q.x, 0.0)) + skinAt(s - vec2(q.x, 0.0)) + skinAt(s + vec2(0.0, q.y)) + skinAt(s - vec2(0.0, q.y))
            + skinAt(s + q) + skinAt(s - q) + skinAt(s + vec2(q.x, -q.y)) + skinAt(s + vec2(-q.x, q.y));
  vec3 ch = area / max(area.r + area.g + area.b, 1e-3);
  vec3 rc = uSkinRef / max(uSkinRef.r + uSkinRef.g + uSkinRef.b, 1e-3);
  float onSkin = 1.0 - smoothstep(0.15, 0.24, distance(ch, rc));
  onSkin *= smoothstep(0.004, 0.02, l);           // ignore near-black (shadows off the arm)
  float mask = mix(1.0, onSkin, uSkinMask);
  gl_FragColor = vec4(max(col, 0.0), cover * uOpacity * fade * mask);
  #include <colorspace_fragment>
}`;

export class Tattoo {
  constructor(videoTex) {
    this.uniforms = {
      uA: { value: 1 }, uB: { value: 0.68 }, uThetaC: { value: 0 }, uSpan: { value: 2 }, uLen: { value: 2 }, uYc: { value: -1 },
      uTaper: { value: 0.035 }, uLift: { value: 1.003 },
      uDesign: { value: null }, uVideo: { value: videoTex }, uRes: { value: new THREE.Vector2(1, 1) },
      uDesignSize: { value: new THREE.Vector2(1, 1) }, uMirror: { value: 1 }, uSpin: { value: 0 }, uFlip: { value: 0 },
      uOpacity: { value: 0.88 }, uSkinDetail: { value: 0.6 }, uSoft: { value: 0.25 }, uLight: { value: 0.85 },
      uInkMode: { value: 0 }, uInk: { value: new THREE.Color('#1d2b4a') },
      uSkinRef: { value: new THREE.Color(0.6, 0.38, 0.28) }, uSkinMask: { value: 1 },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: vert, fragmentShader: frag,
      transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 96, 48), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.size = 1; this.design = null;
  }

  setDesign(def, canvas) {
    this.design = def;
    this.uniforms.uDesign.value?.dispose();
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    this.uniforms.uDesign.value = t;
    this.aspect = canvas.width / canvas.height;
  }

  /** place on the wrist: theta (radians round the wrist, 0 = back), y = centre along arm (local units, negative = toward elbow) */
  layout({ thick, theta, y, size, spin }) {
    const U = this.uniforms;
    const w = (this.design?.width ?? 1.6) * size;
    const h = w / this.aspect;
    U.uB.value = thick; U.uThetaC.value = theta; U.uYc.value = y; U.uSpin.value = spin;
    U.uDesignSize.value.set(w, h);
    // cover the rotated design's bounding circle
    const diag = Math.hypot(w, h);
    const perim = Math.PI * (3 * (1 + thick) - Math.sqrt((3 + thick) * (1 + 3 * thick)));
    U.uSpan.value = Math.min(TAU * 0.999, (diag / perim) * TAU * 1.15);
    U.uLen.value = diag * 1.05;
  }
}

/** Depth-only elliptical cylinder standing in for the arm: hides the far side of straps and tattoos. */
export function makeOccluder() {
  const segs = 96, rows = 24, pos = [], idx = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= segs; i++) pos.push(i / segs, j / rows, 0);
  for (let j = 0; j < rows; j++) for (let i = 0; i < segs; i++) {
    const a = j * (segs + 1) + i, b = a + 1, c = a + segs + 1, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uB: { value: 0.68 }, uTaper: { value: 0.035 }, uY0: { value: -6 }, uY1: { value: 1.2 } },
    vertexShader: `uniform float uB, uTaper, uY0, uY1;
      void main(){ float th = position.x * 6.2831853; float y = mix(uY0, uY1, position.y);
        float k = (1.0 + uTaper * max(-y, 0.0)) * 0.985;
        vec3 p = vec3(k * sin(th), y, uB * k * cos(th));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(0.0); }`,
    colorWrite: false, side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 0; m.frustumCulled = false;
  return m;
}

/** Soft contact shadow ring on the skin around the strap edges. */
export function makeShadowBand() {
  const segs = 128, pos = [], uv = [], idx = [];
  for (let j = 0; j <= 1; j++) for (let i = 0; i <= segs; i++) { pos.push(i / segs, j, 0); uv.push(i / segs, j); }
  for (let i = 0; i < segs; i++) { const a = i, b = i + 1, c = i + segs + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uB: { value: 0.68 }, uW: { value: 1 }, uStrap: { value: 0.6 }, uStrength: { value: 0.45 } },
    vertexShader: `uniform float uB, uW; varying vec2 vUv; varying float vFacing;
      void main(){ vUv = uv; float th = position.x * 6.2831853; float y = (position.y - 0.5) * uW;
        vec3 p = vec3(1.002 * sin(th), y, uB * 1.002 * cos(th));
        vec3 n = normalize(vec3(uB * sin(th), 0.0, cos(th)));
        vFacing = (normalMatrix * n).z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uW, uStrap, uStrength; varying vec2 vUv; varying float vFacing;
      void main(){ float y = abs(vUv.y - 0.5) * uW; float e = uStrap * 0.5;
        float sh = 1.0 - smoothstep(e, e + 0.22, y);
        float a = sh * uStrength * smoothstep(0.0, 0.3, vFacing);
        gl_FragColor = vec4(0.0, 0.0, 0.0, a); }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 1; m.frustumCulled = false;
  return m;
}
