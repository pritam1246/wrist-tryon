// Tattoo designs (procedurally drawn) + a skin-blending shader that wraps the design
// around the elliptical wrist/forearm surface.
import * as THREE from 'three';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ designs
// Tattoo artwork: transparent PNGs in assets/tattoos (alpha = ink coverage, rgb = ink colour).
// `width` = physical width around the wrist, in wrist half-width units (1 unit ≈ 2.75 cm);
// the length along the arm follows from the image's aspect ratio.
export const DESIGNS = [
  { id: 'eye', name: 'Thorned Eye', src: 'assets/tattoos/eye.png', width: 1.9 },
  { id: 'flame', name: 'Flame', src: 'assets/tattoos/flame.png', width: 1.4 },
  { id: 'tiger-sun', name: 'Tiger & Sun', src: 'assets/tattoos/tiger-sun.png', width: 1.3 },
  { id: 'tiger-ink', name: 'Ink Tiger', src: 'assets/tattoos/tiger-ink.png', width: 1.9 },
  { id: 'samurai', name: 'Samurai', src: 'assets/tattoos/samurai.png', width: 1.4 },
  { id: 'dragon', name: 'Dragon', src: 'assets/tattoos/dragon.png', width: 1.7 },
  { id: 'phoenix', name: 'Phoenix', src: 'assets/tattoos/phoenix.png', width: 2.0 },
  { id: 'scorpion', name: 'Scorpion', src: 'assets/tattoos/scorpion.png', width: 1.8 },
];

const designCache = new Map();
/** Load a design's artwork into a canvas (cached). */
export function loadDesign(def) {
  if (!designCache.has(def.id)) designCache.set(def.id, new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      cv.getContext('2d').drawImage(img, 0, 0); res(cv);
    };
    img.onerror = () => rej(new Error('Could not load ' + def.src));
    img.src = def.src;
  }));
  return designCache.get(def.id);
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
