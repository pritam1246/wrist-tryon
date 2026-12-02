// Procedural watch models. Local frame (units = wrist half-width):
//   +X lateral (across the wrist), +Y along the arm toward the fingers, +Z out of the back of the wrist.
// The wrist is an ellipse in the XZ plane with semi-axes (1, thickRatio).
import * as THREE from 'three';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ catalogue
export const WATCHES = [
  { id: 'classic', name: 'Classic Steel', shape: 'round', r: 0.66, h: 0.2, metal: '#b9bec6', rough: 0.22,
    bezel: 'polished', dial: 'classic', strap: 'leather', strapColor: '#6b3f22', strapW: 0.62 },
  { id: 'diver', name: 'Midnight Diver', shape: 'round', r: 0.72, h: 0.26, metal: '#2a2c31', rough: 0.35,
    bezel: 'diver', dial: 'diver', strap: 'rubber', strapColor: '#15171c', strapW: 0.7 },
  { id: 'gold', name: 'Royal Gold', shape: 'round', r: 0.64, h: 0.2, metal: '#e8b85c', rough: 0.18,
    bezel: 'fluted', dial: 'champagne', strap: 'links', strapColor: '#e2b25a', strapW: 0.64, strapMetal: true },
  { id: 'smart', name: 'Smart Watch', shape: 'square', r: 0.66, h: 0.22, metal: '#3a3d44', rough: 0.4,
    bezel: 'none', dial: 'smart', strap: 'sport', strapColor: '#ff6b4a', strapW: 0.66 },
  { id: 'rose', name: 'Rose Minimal', shape: 'round', r: 0.58, h: 0.15, metal: '#e7b4a0', rough: 0.2,
    bezel: 'thin', dial: 'blush', strap: 'mesh', strapColor: '#e2ad98', strapW: 0.5, strapMetal: true },
  { id: 'chrono', name: 'Racing Chrono', shape: 'round', r: 0.7, h: 0.24, metal: '#aeb2b9', rough: 0.3,
    bezel: 'tachy', dial: 'chrono', strap: 'leather', strapColor: '#1f1f22', strapW: 0.68 },
];

// ------------------------------------------------------------------ dials
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function hand(ctx, angle, len, width, color, tail = 0.15, shape = 'baton') {
  ctx.save(); ctx.rotate(angle); ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 6; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 3;
  ctx.beginPath();
  if (shape === 'leaf') {
    ctx.moveTo(0, len * tail); ctx.quadraticCurveTo(width, -len * 0.4, 0, -len); ctx.quadraticCurveTo(-width, -len * 0.4, 0, len * tail);
  } else {
    ctx.moveTo(-width / 2, len * tail); ctx.lineTo(-width / 2.6, -len); ctx.lineTo(width / 2.6, -len); ctx.lineTo(width / 2, len * tail);
  }
  ctx.fill(); ctx.restore();
}

function drawAnalog(ctx, S, style, now) {
  const c = S / 2; ctx.save(); ctx.translate(c, c);
  const R = c * 0.98;
  const P = {
    classic: { bg: ['#ffffff', '#e7e9ee'], ink: '#1a1c22', accent: '#1d3f8f', hands: '#1a1c22', sec: '#b0262b', roman: true },
    diver: { bg: ['#123a6b', '#05142b'], ink: '#e9f3ff', accent: '#ff7a1a', hands: '#f2f6ff', sec: '#ff7a1a', lume: true },
    champagne: { bg: ['#f6e3b4', '#c99f55'], ink: '#4a3410', accent: '#4a3410', hands: '#5a3f12', sec: '#5a3f12', roman: true },
    blush: { bg: ['#fbe9e3', '#e9c3b6'], ink: '#7a4d42', accent: '#b9786a', hands: '#8a5a4e', sec: '#b9786a', minimal: true },
    chrono: { bg: ['#23262d', '#0d0e11'], ink: '#f1f2f5', accent: '#e7c34a', hands: '#f1f2f5', sec: '#e7c34a', chrono: true },
  }[style];
  const g = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R);
  g.addColorStop(0, P.bg[0]); g.addColorStop(1, P.bg[1]);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();

  // sunburst texture
  ctx.globalAlpha = 0.05; ctx.strokeStyle = '#fff';
  for (let i = 0; i < 180; i++) { const a = (i / 180) * TAU; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke(); }
  ctx.globalAlpha = 1;

  // minute track
  ctx.strokeStyle = P.ink; ctx.fillStyle = P.ink;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU; const major = i % 5 === 0;
    if (P.minimal && !major) continue;
    ctx.save(); ctx.rotate(a); ctx.lineWidth = major ? S * 0.012 : S * 0.004;
    ctx.beginPath(); ctx.moveTo(0, -R * 0.94); ctx.lineTo(0, -R * (major ? 0.82 : 0.89)); ctx.stroke(); ctx.restore();
  }
  // numerals
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - Math.PI / 2;
    const rr = R * 0.68;
    if (P.roman) {
      ctx.font = `600 ${S * 0.075}px "Times New Roman", serif`;
      ctx.fillText(romans[i], Math.cos(a) * rr, Math.sin(a) * rr);
    } else if (P.lume) {
      ctx.fillStyle = '#e8ffe6'; ctx.strokeStyle = '#9aa4b0'; ctx.lineWidth = 2;
      ctx.save(); ctx.translate(Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74); ctx.rotate(a + Math.PI / 2);
      if (i % 3 === 0) { ctx.fillRect(-S * 0.025, -S * 0.06, S * 0.05, S * 0.12); ctx.strokeRect(-S * 0.025, -S * 0.06, S * 0.05, S * 0.12); }
      else { ctx.beginPath(); ctx.arc(0, 0, S * 0.028, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.restore(); ctx.fillStyle = P.ink;
    } else if (P.chrono) {
      ctx.font = `700 ${S * 0.07}px "Helvetica Neue", sans-serif`;
      if (i % 3 !== 0 || true) ctx.fillText(String(i === 0 ? 12 : i), Math.cos(a) * rr * 1.08, Math.sin(a) * rr * 1.08);
    } else if (P.minimal && i % 3 === 0) {
      ctx.fillStyle = P.accent; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8, S * 0.018, 0, TAU); ctx.fill(); ctx.fillStyle = P.ink;
    }
  }
  // brand / sub-dials
  ctx.fillStyle = P.accent; ctx.font = `600 ${S * 0.045}px "Helvetica Neue", sans-serif`;
  ctx.fillText(P.lume ? 'AQUA 300m' : P.chrono ? 'CHRONOGRAPH' : P.minimal ? '' : 'WRIST·AR', 0, -R * 0.36);
  if (P.chrono) {
    for (const [x, y] of [[-0.38, 0.12], [0.38, 0.12], [0, 0.46]]) {
      ctx.save(); ctx.translate(x * R, y * R);
      ctx.strokeStyle = '#555a66'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R * 0.17, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#16181c'; ctx.fill();
      for (let i = 0; i < 12; i++) { ctx.save(); ctx.rotate((i / 12) * TAU); ctx.fillStyle = '#c6c9d1'; ctx.fillRect(-1, -R * 0.16, 2, R * 0.04); ctx.restore(); }
      hand(ctx, (now.getSeconds() / 60) * TAU * (x < 0 ? 1 : 3), R * 0.14, S * 0.008, P.sec, 0.1);
      ctx.restore();
    }
  }
  if (P.lume) { ctx.fillStyle = '#c9d8ec'; ctx.font = `500 ${S * 0.035}px sans-serif`; ctx.fillText('AUTOMATIC', 0, R * 0.36); }
  // date window
  if (!P.minimal && !P.chrono) {
    ctx.fillStyle = '#fff'; ctx.fillRect(R * 0.46, -S * 0.03, S * 0.08, S * 0.06);
    ctx.strokeStyle = '#888'; ctx.lineWidth = 1.5; ctx.strokeRect(R * 0.46, -S * 0.03, S * 0.08, S * 0.06);
    ctx.fillStyle = '#111'; ctx.font = `600 ${S * 0.04}px sans-serif`; ctx.fillText(String(now.getDate()), R * 0.46 + S * 0.04, 1);
  }

  const h = now.getHours() % 12, m = now.getMinutes(), s = now.getSeconds() + now.getMilliseconds() / 1000;
  const leaf = P.roman ? 'leaf' : 'baton';
  hand(ctx, ((h + m / 60) / 12) * TAU, R * 0.5, S * 0.04, P.hands, 0.12, leaf);
  hand(ctx, ((m + s / 60) / 60) * TAU, R * 0.76, S * 0.03, P.hands, 0.12, leaf);
  if (P.lume) {
    ctx.save(); ctx.globalAlpha = 0.9; hand(ctx, ((h + m / 60) / 12) * TAU, R * 0.38, S * 0.016, '#d8ffcf', -0.1); hand(ctx, ((m + s / 60) / 60) * TAU, R * 0.62, S * 0.012, '#d8ffcf', -0.1); ctx.restore();
  }
  hand(ctx, (s / 60) * TAU, R * 0.86, S * 0.008, P.sec, 0.25);
  ctx.fillStyle = P.sec; ctx.beginPath(); ctx.arc(0, 0, S * 0.022, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawSmart(ctx, S, now) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, S, S);
  const c = S / 2;
  // activity rings
  const rings = [['#ff2d55', 0.82], ['#a6ff00', 0.64], ['#00e5ff', 0.48]];
  rings.forEach(([col, frac], i) => {
    const r = S * (0.2 - i * 0.045);
    ctx.lineWidth = S * 0.035; ctx.lineCap = 'round';
    ctx.strokeStyle = col + '33'; ctx.beginPath(); ctx.arc(S * 0.27, S * 0.72, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(S * 0.27, S * 0.72, r, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
  });
  const hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0');
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `600 ${S * 0.26}px -apple-system, "SF Pro Rounded", "Helvetica Neue", sans-serif`;
  ctx.fillText(`${hh}:${mm}`, c, S * 0.36);
  ctx.font = `500 ${S * 0.06}px -apple-system, sans-serif`; ctx.fillStyle = '#ff6b4a';
  ctx.fillText(now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase(), c, S * 0.13);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ddd'; ctx.font = `500 ${S * 0.055}px -apple-system, sans-serif`;
  ctx.fillText('♥ 72 BPM', S * 0.55, S * 0.64);
  ctx.fillStyle = '#9aa'; ctx.fillText(`${(8000 + now.getMinutes() * 37).toLocaleString()} steps`, S * 0.55, S * 0.74);
  ctx.fillText('☀ 24°', S * 0.55, S * 0.84);
  // seconds progress bar
  ctx.fillStyle = '#222'; roundRect(ctx, S * 0.1, S * 0.93, S * 0.8, S * 0.02, S * 0.01); ctx.fill();
  ctx.fillStyle = '#ff6b4a'; roundRect(ctx, S * 0.1, S * 0.93, S * 0.8 * (now.getSeconds() / 60), S * 0.02, S * 0.01); ctx.fill();
}

export function drawDial(ctx, S, style, now = new Date()) {
  ctx.clearRect(0, 0, S, S);
  if (style === 'smart') drawSmart(ctx, S, now); else drawAnalog(ctx, S, style, now);
}

// ------------------------------------------------------------------ strap textures
function strapTexture(type, color) {
  const W = 1024, H = 128;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const bump = document.createElement('canvas'); bump.width = W; bump.height = H;
  const c = cv.getContext('2d'), b = bump.getContext('2d');
  c.fillStyle = color; c.fillRect(0, 0, W, H);
  b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  const rnd = mulberry(7);
  if (type === 'leather') {
    for (let i = 0; i < 9000; i++) { // grain
      const x = rnd() * W, y = rnd() * H, v = rnd();
      c.fillStyle = `rgba(${v > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + rnd() * 0.05})`; c.fillRect(x, y, 2, 2);
      b.fillStyle = `rgba(0,0,0,${0.2 * rnd()})`; b.fillRect(x, y, 2, 2);
    }
    c.setLineDash([10, 8]); c.lineWidth = 3; c.strokeStyle = 'rgba(240,225,200,0.75)';
    for (const y of [14, H - 14]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    b.setLineDash([10, 8]); b.lineWidth = 3; b.strokeStyle = '#303030';
    for (const y of [14, H - 14]) { b.beginPath(); b.moveTo(0, y); b.lineTo(W, y); b.stroke(); }
    // keeper loops + holes on the inner side
    c.setLineDash([]);
    for (let i = 0; i < 6; i++) { const x = W * 0.62 + i * 34; c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.arc(x, H / 2, 5, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(W * 0.43, 0, 26, H);
  } else if (type === 'rubber' || type === 'sport') {
    for (let x = 0; x < W; x += type === 'rubber' ? 22 : 10) {
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, 18, type === 'rubber' ? 9 : 2, H - 36);
      b.fillStyle = '#404040'; b.fillRect(x, 18, type === 'rubber' ? 9 : 2, H - 36);
    }
    if (type === 'sport') {
      for (let i = 0; i < 7; i++) { const x = W * 0.6 + i * 30; c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(x, H / 2, 6, 0, TAU); c.fill(); }
    }
  } else if (type === 'links') {
    const n = 34;
    for (let i = 0; i < n; i++) {
      const x = (i / n) * W, w = W / n;
      // three-piece link: centre polished, outer brushed
      const g = c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(0.15, 'rgba(255,255,255,0.15)'); g.addColorStop(0.85, 'rgba(0,0,0,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.45)');
      c.fillStyle = g; c.fillRect(x, 0, w, H);
      b.fillStyle = '#202020'; b.fillRect(x, 0, 2, H);
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(x, H * 0.32, w, 2); c.fillRect(x, H * 0.68, w, 2);
      b.fillStyle = '#404040'; b.fillRect(x, H * 0.32, w, 2); b.fillRect(x, H * 0.68, w, 2);
    }
  } else if (type === 'mesh') {
    for (let y = 0; y < H; y += 3) for (let x = (y / 3) % 2 ? 0 : 2; x < W; x += 4) {
      c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, y, 2, 2); b.fillStyle = '#505050'; b.fillRect(x, y, 2, 2);
    }
  }
  // edges darker
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(0.08, 'rgba(0,0,0,0)'); g.addColorStop(0.92, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const bmap = new THREE.CanvasTexture(bump);
  return { map, bmap };
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ geometry
/** Closed elliptical band (strap) with outer, inner and edge faces. */
export function bandGeometry(a, b, width, thick, segs = 160) {
  const pos = [], nor = [], uv = [], idx = [];
  const ring = (sa, sb, yy, outward, v) => {
    const start = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = (i / segs) * TAU;
      const x = sa * Math.sin(t), z = sb * Math.cos(t);
      let nx = sb * Math.sin(t), nz = sa * Math.cos(t); const l = Math.hypot(nx, nz); nx /= l; nz /= l;
      pos.push(x, yy, z); nor.push(nx * outward, 0, nz * outward); uv.push(i / segs, v);
    }
    return start;
  };
  const strip = (s0, s1, flip) => {
    for (let i = 0; i < segs; i++) {
      const a0 = s0 + i, a1 = s0 + i + 1, b0 = s1 + i, b1 = s1 + i + 1;
      if (flip) idx.push(a0, a1, b0, a1, b1, b0); else idx.push(a0, b0, a1, a1, b0, b1);
    }
  };
  const hw = width / 2;
  const oa = a + thick, ob = b + thick;
  // outer
  strip(ring(oa, ob, -hw, 1, 0), ring(oa, ob, hw, 1, 1), true);
  // inner
  strip(ring(a, b, -hw, -1, 0), ring(a, b, hw, -1, 1), false);
  // edges (normals along ±Y)
  const edge = (yy, ny) => {
    const s0 = pos.length / 3;
    for (let i = 0; i <= segs; i++) { const t = (i / segs) * TAU; pos.push(a * Math.sin(t), yy, b * Math.cos(t)); nor.push(0, ny, 0); uv.push(i / segs, 0.02); }
    const s1 = pos.length / 3;
    for (let i = 0; i <= segs; i++) { const t = (i / segs) * TAU; pos.push(oa * Math.sin(t), yy, ob * Math.cos(t)); nor.push(0, ny, 0); uv.push(i / segs, 0.02); }
    strip(s0, s1, ny > 0);
  };
  edge(hw, 1); edge(-hw, -1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function roundedRectShape(w, h, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}

// ------------------------------------------------------------------ watch object
export class Watch {
  constructor(def, envMap) {
    this.def = def;
    this.group = new THREE.Group();       // positioned on the wrist frame
    this.caseGroup = new THREE.Group();   // case parts (can be rotated 180° for the other hand)
    this.group.add(this.caseGroup);
    this.thickRatio = 0.68; this.snug = 1.04;
    this.strapColor = def.strapColor;
    this.shine = 0.75;

    const S = 512;
    this.dialCanvas = document.createElement('canvas'); this.dialCanvas.width = this.dialCanvas.height = S;
    this.dialCtx = this.dialCanvas.getContext('2d');
    this.dialTex = new THREE.CanvasTexture(this.dialCanvas); this.dialTex.colorSpace = THREE.SRGBColorSpace; this.dialTex.anisotropy = 8;
    drawDial(this.dialCtx, S, def.dial);
    this.dialTex.needsUpdate = true;

    this.metalMat = new THREE.MeshStandardMaterial({ color: def.metal, metalness: 1, roughness: def.rough, envMap, envMapIntensity: 1 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: '#15161a', metalness: 0.6, roughness: 0.4, envMap });
    this.strapMat = new THREE.MeshStandardMaterial({ envMap, roughness: def.strapMetal ? 0.25 : 0.7, metalness: def.strapMetal ? 1 : 0, bumpScale: 1.5 });
    this.setStrapColor(def.strapColor);

    this.buildCase(envMap);
    this.buildStrap();
    this.setShine(this.shine);
  }

  buildCase(envMap) {
    const d = this.def, r = d.r, h = d.h, cg = this.caseGroup;
    if (d.shape === 'round') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.97, h, 96, 1), this.metalMat);
      body.rotation.x = Math.PI / 2; cg.add(body);
      const bz = h / 2;
      // bezel
      if (d.bezel !== 'none') {
        const tube = d.bezel === 'thin' ? 0.035 : d.bezel === 'diver' || d.bezel === 'tachy' ? 0.1 : 0.07;
        const bez = new THREE.Mesh(new THREE.TorusGeometry(r - tube * 0.9, tube, 24, 120), d.bezel === 'diver' || d.bezel === 'tachy' ? this.bezelInsertMat(d.bezel, envMap) : this.metalMat);
        bez.position.z = bz; bez.scale.z = 0.6; cg.add(bez);
        if (d.bezel === 'fluted') { // fluting ridges
          const fl = new THREE.Group();
          for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.09, 0.05), this.metalMat); const a = (i / 48) * TAU; m.position.set(Math.cos(a) * (r - 0.06), Math.sin(a) * (r - 0.06), bz + 0.02); m.rotation.z = a; fl.add(m); }
          cg.add(fl);
        }
      }
      const dialR = r * (d.bezel === 'diver' || d.bezel === 'tachy' ? 0.8 : 0.88);
      const dial = new THREE.Mesh(new THREE.CircleGeometry(dialR, 96), new THREE.MeshStandardMaterial({ map: this.dialTex, roughness: 0.45, metalness: 0.1, envMap, envMapIntensity: 0.4 }));
      dial.position.z = bz + 0.005; dial.rotation.z = -Math.PI / 2; // 12 o'clock toward +X (across the wrist)
      this.dial = dial; cg.add(dial);
      // domed crystal
      const glass = new THREE.Mesh(new THREE.SphereGeometry(dialR * 2.2, 64, 16, 0, TAU, 0, Math.asin(1 / 2.2)),
        new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.12, envMap, envMapIntensity: 2.2, clearcoat: 1, depthWrite: false }));
      glass.rotation.x = Math.PI / 2; glass.position.z = bz - dialR * 2.2 * Math.cos(Math.asin(1 / 2.2)) + 0.02; cg.add(glass);
      // crown toward the fingers (3 o'clock)
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 24), this.metalMat);
      crown.position.set(0, r + 0.04, 0); cg.add(crown);
      if (d.dial === 'chrono') for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 16), this.metalMat);
        const a = Math.PI / 2 + s * 0.55; p.position.set(Math.cos(a) * (r + 0.03), Math.sin(a) * (r + 0.03), 0); p.rotation.z = a - Math.PI / 2; cg.add(p);
      }
    } else {
      const w = r * 1.75, hh = r * 2.05;
      const shape = roundedRectShape(w, hh, r * 0.45);
      const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: h * 0.7, bevelEnabled: true, bevelThickness: h * 0.15, bevelSize: 0.05, bevelSegments: 6, curveSegments: 24 }), this.metalMat);
      body.position.z = -h / 2; cg.add(body);
      const screenShape = roundedRectShape(w * 0.86, hh * 0.86, r * 0.36);
      const sg = new THREE.ShapeGeometry(screenShape, 24);
      // map UVs to 0..1
      sg.computeBoundingBox(); const bb = sg.boundingBox, uvA = sg.attributes.uv, pA = sg.attributes.position;
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, (pA.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pA.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
      const screen = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: this.dialTex, toneMapped: false }));
      screen.position.z = h / 2 + 0.06; screen.rotation.z = -Math.PI / 2; this.dial = screen; cg.add(screen);
      const glass = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(w * 0.98, hh * 0.98, r * 0.44), 24),
        new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.02, transparent: true, opacity: 0.1, envMap, envMapIntensity: 2.5, clearcoat: 1, depthWrite: false }));
      glass.position.z = h / 2 + 0.075; glass.rotation.z = -Math.PI / 2; cg.add(glass);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 24), this.metalMat);
      crown.position.set(-0.2, w / 2 + 0.04, 0.02); cg.add(crown);
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.08), this.metalMat);
      btn.position.set(0.25, w / 2 + 0.02, 0.0); cg.add(btn);
      body.rotation.z = Math.PI / 2;
    }
    // lugs at 12 and 6 (±X) bridging case to strap
    if (d.shape === 'round') for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.12), this.metalMat);
      lug.position.set(sx * (r + 0.06), sy * (d.strapW / 2 - 0.02), -0.02); lug.rotation.y = sx * 0.35; cg.add(lug);
    }
  }

  bezelInsertMat(kind, envMap) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 64; const c = cv.getContext('2d');
    c.fillStyle = kind === 'diver' ? '#0d2246' : '#111'; c.fillRect(0, 0, 1024, 64);
    c.fillStyle = '#e8eef8'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 60; i++) {
      const x = (i / 60) * 1024;
      if (i % 10 === 0) { c.font = '700 26px sans-serif'; c.fillText(kind === 'diver' ? String(60 - i).replace('60', '▼') : String(60 + i * 4), x, 32); }
      else c.fillRect(x - 1.5, 18, 3, i % 5 === 0 ? 28 : 14);
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    t.rotation = 0; t.repeat.set(-1, 1);
    // torus UV: u around ring, v around tube — we only want the top, but the whole tube is fine
    return new THREE.MeshStandardMaterial({ map: t, metalness: 0.4, roughness: 0.35, envMap });
  }

  buildStrap() {
    if (this.strap) { this.group.remove(this.strap); this.strap.geometry.dispose(); }
    const thick = this.def.strapMetal ? 0.07 : 0.09;
    const g = bandGeometry(this.snug, this.thickRatio * this.snug, this.def.strapW, thick);
    this.strap = new THREE.Mesh(g, this.strapMat);
    this.group.add(this.strap);
    // case sits on top of the band
    this.caseGroup.position.z = this.thickRatio * this.snug + thick + this.def.h / 2 - 0.04;
    this.strapTop = this.caseGroup.position.z;
  }

  setFit(thickRatio, snug) {
    if (thickRatio === this.thickRatio && snug === this.snug) return;
    this.thickRatio = thickRatio; this.snug = snug; this.buildStrap();
  }

  setStrapColor(color) {
    this.strapColor = color;
    const { map, bmap } = strapTexture(this.def.strap, color);
    this.strapMat.map?.dispose(); this.strapMat.bumpMap?.dispose();
    this.strapMat.map = map; this.strapMat.bumpMap = bmap; this.strapMat.needsUpdate = true;
  }

  setShine(v) {
    this.shine = v;
    this.metalMat.roughness = THREE.MathUtils.lerp(0.65, 0.08, v);
    this.metalMat.envMapIntensity = 0.25 + v * 0.55;
    if (this.def.strapMetal) { this.strapMat.roughness = THREE.MathUtils.lerp(0.7, 0.2, v); this.strapMat.envMapIntensity = 0.25 + v * 0.5; }
    // drop cached bases so setEnvIntensity() rescales from the new values
    this.group.traverse(o => { if (o.material) delete o.material.userData.base; });
  }

  setEnvIntensity(k) {
    this.group.traverse(o => { if (o.material && 'envMapIntensity' in o.material && !o.material.userData.fixed) o.material.userData.base ??= o.material.envMapIntensity; });
    this.group.traverse(o => { if (o.material && o.material.userData.base !== undefined) o.material.envMapIntensity = o.material.userData.base * k; });
  }

  tick(now) {
    // redraw dial ~10x per second for a sweeping seconds hand
    const t = now.getTime();
    if (this._last && t - this._last < 100) return;
    this._last = t;
    drawDial(this.dialCtx, 512, this.def.dial, now);
    this.dialTex.needsUpdate = true;
  }

  dispose() {
    this.group.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose?.(); o.material.dispose(); } });
  }
}

export function watchThumbnail(def) {
  const S = 256; const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  // strap
  c.fillStyle = def.strapColor; c.fillRect(S * 0.31, 0, S * 0.38, S);
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(S * 0.31, 0, S * 0.03, S); c.fillRect(S * 0.66, 0, S * 0.03, S);
  // case
  const R = S * 0.36;
  const g = c.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#fff'); g.addColorStop(0.4, def.metal); g.addColorStop(1, '#333');
  c.fillStyle = g;
  if (def.shape === 'round') { c.beginPath(); c.arc(S / 2, S / 2, R, 0, TAU); c.fill(); }
  else { roundRect(c, S / 2 - R * 0.85, S / 2 - R, R * 1.7, R * 2, R * 0.4); c.fill(); }
  const dc = document.createElement('canvas'); dc.width = dc.height = 256; drawDial(dc.getContext('2d'), 256, def.dial, new Date(2024, 0, 1, 10, 9, 36));
  c.save();
  if (def.shape === 'round') { c.beginPath(); c.arc(S / 2, S / 2, R * 0.86, 0, TAU); c.clip(); c.drawImage(dc, S / 2 - R * 0.86, S / 2 - R * 0.86, R * 1.72, R * 1.72); }
  else { roundRect(c, S / 2 - R * 0.72, S / 2 - R * 0.86, R * 1.44, R * 1.72, R * 0.3); c.clip(); c.drawImage(dc, S / 2 - R * 0.86, S / 2 - R * 0.86, R * 1.72, R * 1.72); }
  c.restore();
  return cv.toDataURL();
}
