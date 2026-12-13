// Watches: 3D models (GLB) fitted onto the wrist rig.
//
// Rig frame (see main.js): X = across the wrist (lateral), Y = along the arm toward the
// fingers, Z = out of the back of the wrist. Units = wrist half-width, so the skin is the
// ellipse x² + (z/thick)² = 1.
//
// Each model needs a short fit spec, measured once from the model itself:
//   lat / arm / dor : which model axis runs across the wrist, along the arm, and out of the face
//   centre          : the middle of the band loop (where the wrist goes), in model units
//   innerLat/innerDor : inner half-width / half-height of the band loop, in model units
// The model is then scaled so its band loop sits exactly on the wrist ellipse (times "snug").
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const WATCHES = [
  {
    id: 'classic', name: 'Rose Gold Classic', url: 'models/watches/watches.glb',
    lat: [0, 0, 1], arm: [1, 0, 0], dor: [0, 1, 0],
    centre: [0, -3.22, 0], innerLat: 3.09, innerDor: 2.53, bandArm: 2.18,
    strapMats: ['Strap', 'StichBig', 'StichSmall'], strapColor: '#ffffff',
  },
  {
    id: 'omni', name: 'Hero Gauntlet', url: 'models/watches/ben_ten_watch.glb',
    lat: [1, 0, 0], arm: [0, 0, -1], dor: [0, 1, 0],
    centre: [0, 0.0735, 0], innerLat: 0.091, innerDor: 0.0715, bandArm: 0.256,
    strapMats: [], strapColor: '#ffffff',
  },
];

const loader = new GLTFLoader();
const cache = new Map();
function loadModel(url) {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then(g => g.scene));
  return cache.get(url);
}

// model -> rig orientation matrix (rows = rig axes expressed in model coordinates)
function orientMatrix(def) {
  const [a, b, c] = [def.lat, def.arm, def.dor];
  const R = new THREE.Matrix4().set(
    a[0], a[1], a[2], 0,
    b[0], b[1], b[2], 0,
    c[0], c[1], c[2], 0,
    0, 0, 0, 1);
  const t = new THREE.Vector3(...def.centre).applyMatrix4(R).negate();
  R.setPosition(t);
  return R;
}

export class Watch {
  static async load(def, envMap) {
    const scene = await loadModel(def.url);
    return new Watch(def, scene.clone(true), envMap);
  }

  constructor(def, model, envMap) {
    this.def = def;
    this.group = new THREE.Group();      // placed on the wrist (position along arm, tilt, rotation)
    this.flip = new THREE.Group();       // 180° about the wrist normal for the other hand
    this.fit = new THREE.Group();        // scales the band loop onto the wrist ellipse
    this.orient = new THREE.Group();     // model axes -> rig axes, band centre -> origin
    this.orient.matrixAutoUpdate = false; this.orient.matrix.copy(orientMatrix(def));
    this.group.add(this.flip); this.flip.add(this.fit); this.fit.add(this.orient); this.orient.add(model);
    this.model = model;

    // own copies of materials so tinting one watch never affects another
    this.mats = []; this.strapMatsList = [];
    model.traverse(o => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      const m = o.material;
      m.envMap = envMap;
      m.userData.baseEnv = 1;
      m.userData.baseColor = m.color ? m.color.clone() : null;
      this.mats.push(m);
      if (def.strapMats.includes(m.name)) this.strapMatsList.push(m);
      o.frustumCulled = false;
    });
    this.shine = 0.75; this.env = 1;
    this.thick = 0.68; this.snug = 1.04; this.size = 1;
    this.applyFit();
  }

  // band width along the arm, in rig units (used by the contact shadow)
  get strapW() { return this.def.bandArm * this.sArm; }

  applyFit() {
    const d = this.def, s = this.size;
    const sLat = (this.snug / d.innerLat) * s;
    const sDor = (this.snug * this.thick / d.innerDor) * s;
    this.sArm = sLat;
    this.fit.scale.set(sLat, sLat, sDor);
  }

  place({ thick, snug, size, flip }) {
    if (thick !== this.thick || snug !== this.snug || size !== this.size) {
      this.thick = thick; this.snug = snug; this.size = size; this.applyFit();
    }
    this.flip.rotation.z = flip ? Math.PI : 0;
  }

  setStrapColor(color) {
    const c = new THREE.Color(color);
    for (const m of this.strapMatsList) if (m.color) m.color.copy(m.userData.baseColor).multiply(c);
  }

  setShine(v) { this.shine = v; this.updateEnv(); }
  setEnvIntensity(k) { if (Math.abs(k - this.env) > 0.01) { this.env = k; this.updateEnv(); } }
  updateEnv() {
    const e = (0.35 + this.shine * 0.9) * this.env;
    for (const m of this.mats) if ('envMapIntensity' in m) m.envMapIntensity = e;
  }

  tick() { /* model hands are a single mesh, nothing to animate */ }

  dispose() { for (const m of this.mats) m.dispose(); }
}

// Thumbnail: render the model face-on into a small offscreen canvas.
let thumbRenderer = null;
export async function watchThumbnail(def, envMap) {
  const scene = (await loadModel(def.url)).clone(true);
  if (!thumbRenderer) {
    thumbRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    thumbRenderer.setSize(256, 256, false);
    thumbRenderer.outputColorSpace = THREE.SRGBColorSpace;
    thumbRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  }
  const s = new THREE.Scene();
  const env = new THREE.PMREMGenerator(thumbRenderer).fromScene(new (await import('three/addons/RoomEnvironment.js')).RoomEnvironment(), 0.04).texture;
  s.environment = env;
  s.add(new THREE.HemisphereLight(0xffffff, 0x404050, 1.2));
  const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(orientMatrix(def));
  holder.add(scene); s.add(holder); holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const R = Math.max(sz.x, sz.y) * 0.58;
  const cam = new THREE.OrthographicCamera(-R, R, R, -R, -100 * R, 100 * R);
  // look at the face (rig +Z), with the arm (rig +Y) pointing up
  cam.position.set(c.x, c.y, c.z + R * 4); cam.up.set(0, 1, 0); cam.lookAt(c);
  thumbRenderer.setClearColor(0x000000, 0);
  thumbRenderer.render(s, cam);
  env.dispose();
  return thumbRenderer.domElement.toDataURL('image/png');
}
