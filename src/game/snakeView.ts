// The snake's look: instanced rounded body segments with the skin's stripe pattern, a big-eyed head, blob shadows.
import * as THREE from 'three';
import type { SkinDef } from '../core/skins';
import { SEG_R, SPACING } from '../core/snake';
import { MB } from './mb';

export const MAX_SEG = 90;
const ROLE_MAIN = 0, ROLE_STRIPE = 1, ROLE_BELLY = 2;

function hash(i: number) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/** Segment geometry with three material groups: main skin, stripe pattern, belly. */
function segmentGeometry(skin: SkinDef): THREE.BufferGeometry {
  const src = new THREE.IcosahedronGeometry(1, 1); // polyhedra are already non-indexed
  const p = src.attributes.position;
  const tris: { role: number; v: number[] }[] = [];
  for (let f = 0; f < p.count / 3; f++) {
    const v: number[] = [];
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) {
      const i = f * 3 + k;
      v.push(p.getX(i), p.getY(i), p.getZ(i));
      cx += p.getX(i) / 3; cy += p.getY(i) / 3; cz += p.getZ(i) / 3;
    }
    let role = ROLE_MAIN;
    if (cy < -0.42) role = ROLE_BELLY;
    else if (skin.pattern === 'band') { if (cy > 0.05 && cz > -0.15 - (1 - Math.abs(cx)) * 0.1 && cz < 0.5 - Math.abs(cx) * 0.9) role = ROLE_STRIPE; }
    else if (skin.pattern === 'spots') { if (cy > -0.2 && hash(f) < 0.3) role = ROLE_STRIPE; }
    else if (skin.pattern === 'ring') { if (Math.abs(cz) < 0.3) role = ROLE_STRIPE; }
    else if (skin.pattern === 'scales') { if (cy > -0.3 && hash(f * 3) < 0.4) role = ROLE_STRIPE; }
    tris.push({ role, v });
  }
  const pos: number[] = [];
  const g = new THREE.BufferGeometry();
  let start = 0;
  for (let role = 0; role < 3; role++) {
    const list = tris.filter((t) => t.role === role);
    for (const t of list) pos.push(...t.v);
    g.addGroup(start, list.length * 3, role);
    start += list.length * 3;
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.scale(SEG_R * 1.12, SEG_R * 0.92, SPACING * 0.82);
  g.computeVertexNormals();
  src.dispose();
  return g;
}

function skinMaterial(color: number, shine: number, glow = false): THREE.Material {
  if (glow) return new THREE.MeshBasicMaterial({ color, fog: false });
  if (shine > 0) return new THREE.MeshPhongMaterial({ color, flatShading: true, shininess: shine, specular: 0x666655 });
  return new THREE.MeshLambertMaterial({ color, flatShading: true });
}

/** Head model per skin (forward = +z). */
export function headModel(skin: SkinDef, scarf = false): THREE.Group {
  const m = new MB();
  const main = skin.rainbow ? 0x5fd0ff : skin.main;
  const stripe = skin.rainbow ? 0xb06cff : skin.stripe;
  m.add(new THREE.IcosahedronGeometry(1, 1), main, { y: 0.44, z: 0.12, sx: 0.52, sy: 0.36, sz: 0.66 }, 0.06);
  m.add(new THREE.IcosahedronGeometry(1, 1), skin.belly, { y: 0.3, z: 0.16, sx: 0.46, sy: 0.2, sz: 0.58 }, 0.04);
  if (!skin.glowStripe) m.add(new THREE.IcosahedronGeometry(1, 0), stripe, { y: 0.66, z: -0.02, sx: 0.24, sy: 0.12, sz: 0.36 }, 0.05);
  if (skin.extra === 'visor') {
    m.add(new THREE.IcosahedronGeometry(1, 1), 0x2a333d, { y: 0.6, z: 0.28, sx: 0.5, sy: 0.16, sz: 0.36 });
    m.addGlow(new THREE.BoxGeometry(0.8, 0.07, 0.3), skin.stripe, { y: 0.62, z: 0.36 });
  } else {
    for (const s of [1, -1]) {
      m.add(new THREE.IcosahedronGeometry(0.2, 1), 0xffffff, { x: s * 0.3, y: 0.6, z: 0.24 }, 0);
      m.add(new THREE.IcosahedronGeometry(0.12, 1), skin.extra === 'horns' ? 0x2a1608 : skin.eye, { x: s * 0.36, y: 0.62, z: 0.34 }, 0);
      if (skin.extra === 'horns') m.addGlow(new THREE.IcosahedronGeometry(0.075, 1), skin.eye, { x: s * 0.385, y: 0.625, z: 0.37 });
      m.addGlow(new THREE.IcosahedronGeometry(0.04, 0), 0xffffff, { x: s * 0.4, y: 0.69, z: 0.41 });
      m.add(new THREE.IcosahedronGeometry(0.035, 0), 0x1a1a1a, { x: s * 0.1, y: 0.52, z: 0.74 }, 0);
    }
  }
  if (skin.extra === 'horns') {
    for (const s of [1, -1]) {
      m.add(new THREE.ConeGeometry(0.08, 0.5, 5), 0x3a302a, { x: s * 0.2, y: 0.82, z: -0.18, rx: -0.9, rz: -s * 0.25 });
      m.add(new THREE.ConeGeometry(0.06, 0.3, 4), skin.stripe, { x: s * 0.44, y: 0.5, z: -0.12, rx: -1.2, rz: -s * 1.1 });
    }
  }
  if (skin.extra === 'ears') {
    for (const s of [1, -1]) {
      m.add(new THREE.ConeGeometry(0.12, 0.24, 4), skin.main, { x: s * 0.26, y: 0.8, z: -0.06, rz: -s * 0.3 });
      m.add(new THREE.ConeGeometry(0.06, 0.14, 4), 0xf2a0a0, { x: s * 0.26, y: 0.79, z: -0.01, rz: -s * 0.3 });
    }
  }
  if (scarf) {
    m.add(new THREE.TorusGeometry(0.42, 0.11, 5, 12), 0xd93a32, { y: 0.36, z: -0.38, rx: Math.PI / 2, sy: 1, sx: 1.05 });
    m.add(new THREE.TorusGeometry(0.42, 0.06, 4, 12), 0xf6f2ea, { y: 0.36, z: -0.38, rx: Math.PI / 2, sx: 1.07, sy: 1.02, s: 1.02 });
    m.add(new THREE.BoxGeometry(0.2, 0.06, 0.6), 0xd93a32, { x: 0.32, y: 0.32, z: -0.75, ry: -0.5, rz: 0.3 });
    m.add(new THREE.BoxGeometry(0.21, 0.065, 0.12), 0xf6f2ea, { x: 0.39, y: 0.32, z: -0.88, ry: -0.5, rz: 0.3 });
  }
  const solid = skin.shine > 0
    ? new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: skin.shine, specular: 0x666655 })
    : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const g = m.build(solid);
  // flicking forked tongue
  const tongue = new MB();
  tongue.add(new THREE.BoxGeometry(0.05, 0.02, 0.35), 0xe0345a, { z: 0.17 }, 0);
  tongue.add(new THREE.BoxGeometry(0.035, 0.02, 0.14), 0xe0345a, { x: 0.035, z: 0.37, ry: 0.4 }, 0);
  tongue.add(new THREE.BoxGeometry(0.035, 0.02, 0.14), 0xe0345a, { x: -0.035, z: 0.37, ry: -0.4 }, 0);
  const t = tongue.build();
  t.name = 'tongue';
  t.position.set(0, 0.34, 0.68);
  t.scale.z = 0.01;
  g.add(t);
  return g;
}

let shadowTex: THREE.Texture | null = null;
export function blobTexture(): THREE.Texture {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c);
  return shadowTex;
}

export class SnakeView {
  readonly group = new THREE.Group();
  body!: THREE.InstancedMesh;
  head!: THREE.Group;
  shadows: THREE.InstancedMesh;
  private skin!: SkinDef;
  private mats: THREE.Material[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private fwd = new THREE.Vector3(0, 0, 1);
  private col = new THREE.Color();
  private tongueT = 0;
  pulse = 0;
  scarf = false;

  constructor(skin: SkinDef, scarf = false) {
    this.scarf = scarf;
    const sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }), MAX_SEG + 1);
    this.shadows.frustumCulled = false;
    this.shadows.renderOrder = 1;
    this.group.add(this.shadows);
    this.setSkin(skin);
  }

  setSkin(skin: SkinDef): void {
    if (this.body) { this.group.remove(this.body); this.body.geometry.dispose(); }
    if (this.head) this.group.remove(this.head);
    this.mats.forEach((m) => m.dispose());
    this.skin = skin;
    this.mats = [skinMaterial(skin.main, skin.shine), skinMaterial(skin.stripe, skin.shine, skin.glowStripe), skinMaterial(skin.belly, skin.shine)];
    this.body = new THREE.InstancedMesh(segmentGeometry(skin), this.mats, MAX_SEG);
    this.body.frustumCulled = false; // instances move all over the arena; the base bounds would cull them
    this.body.count = 0;
    this.body.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SEG * 3).fill(1), 3);
    this.head = headModel(skin, this.scarf);
    this.group.add(this.body, this.head);
  }

  /**
   * Place the snake. pts: segment centers (x, y, z triples) from the head backwards; head at hx,hy,hz facing (dx,dy,dz).
   */
  setPose(pts: Float32Array, n: number, hx: number, hy: number, hz: number, dx: number, dy: number, dz: number, time: number, shadows = true): void {
    n = Math.min(n, MAX_SEG);
    const b = this.body;
    let px = hx, py = hy + SEG_R * 0.9, pz = hz;
    for (let i = 0; i < n; i++) {
      const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2];
      this.v.set(px - x, py - (y + SEG_R * 0.9), pz - z);
      if (this.v.lengthSq() < 1e-6) this.v.set(dx, dy, dz);
      this.v.normalize();
      this.q.setFromUnitVectors(this.fwd, this.v);
      const fromTail = n - 1 - i;
      const taper = fromTail < 7 ? 0.38 + 0.62 * (fromTail / 7) : 1;
      const swell = 1 + this.pulse * 0.25 * Math.max(0, 1 - i / 6);
      this.s.set(taper * swell, taper * swell, 1);
      this.m.compose(this.v.set(x, y + SEG_R * 0.9 * taper, z), this.q, this.s);
      b.setMatrixAt(i, this.m);
      if (this.skin.rainbow) this.col.setHSL(((i * 0.045 + time * 0.1) % 1 + 1) % 1, 0.85, 0.6);
      else { const k = i % 2 ? 0.93 : 1; this.col.setRGB(k, k, k); }
      b.setColorAt(i, this.col);
      if (shadows) {
        this.m.compose(this.v.set(x, 0.03, z), this.q.identity(), this.s.set(1.5 * taper, 1, 1.6 * taper));
        this.shadows.setMatrixAt(i + 1, this.m);
      }
      px = x; py = y + SEG_R * 0.9 * taper; pz = z;
    }
    b.count = n;
    b.instanceMatrix.needsUpdate = true;
    if (b.instanceColor) b.instanceColor.needsUpdate = true;
    // head
    this.head.position.set(hx, hy, hz);
    this.v.set(dx, dy, dz).normalize();
    this.q.setFromUnitVectors(this.fwd, this.v);
    this.head.quaternion.copy(this.q);
    const hs = 1.38 * (1 + this.pulse * 0.18);
    this.head.scale.setScalar(hs);
    this.pulse = Math.max(0, this.pulse - 0.05);
    const tongue = this.head.getObjectByName('tongue')!;
    this.tongueT = time % 2.6;
    tongue.scale.z = this.tongueT < 0.35 ? Math.sin((this.tongueT / 0.35) * Math.PI) : 0.01;
    if (shadows) {
      this.m.compose(this.v.set(hx, 0.035, hz), this.q.identity(), this.s.set(1.7, 1, 2.1));
      this.shadows.setMatrixAt(0, this.m);
      this.shadows.count = n + 1;
      this.shadows.instanceMatrix.needsUpdate = true;
    } else this.shadows.count = 0;
  }

  dispose(): void {
    this.body.geometry.dispose();
    this.mats.forEach((m) => m.dispose());
  }
}

/** A coiled resting pose (shop / menus): returns segment points and head pose. */
export function coilPose(n: number): { pts: Float32Array; head: [number, number, number]; dir: [number, number, number] } {
  const pts = new Float32Array(n * 3);
  // the path from the head backwards: neck rising out of a 1.3-turn coil
  const path: THREE.Vector3[] = [];
  const neck = 7;
  for (let i = 0; i <= 400; i++) {
    const t = i / 400;
    let x, y, z;
    const L = 0.62 * (n + 2);
    const s = t * L;
    if (s < neck * 0.6) {
      const k = s / (neck * 0.6);
      x = 0.2 * Math.sin(k * 2); y = 1.6 * (1 - k) + 0.0; z = 0.9 - k * 0.6 - Math.sin(k * Math.PI) * 0.4;
    } else {
      const s2 = s - neck * 0.6;
      const a = s2 / 1.25;
      const r = 1.45 - s2 * 0.018;
      x = Math.sin(a + 0.4) * r; z = 0.3 - Math.cos(a + 0.4) * r * 0.95 + 0.0;
      y = Math.max(0, 0.08 * Math.sin(a * 2)) + Math.max(0, 0.45 - s2 * 0.06);
    }
    path.push(new THREE.Vector3(x, y, z));
  }
  // resample by arc length
  const lens = [0];
  for (let i = 1; i < path.length; i++) lens.push(lens[i - 1] + path[i].distanceTo(path[i - 1]));
  const at = (d: number) => {
    let j = lens.findIndex((l) => l >= d);
    if (j <= 0) j = j === 0 ? 1 : path.length - 1;
    const f = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]);
    return path[j - 1].clone().lerp(path[j], Math.min(1, Math.max(0, f)));
  };
  const h = at(0);
  const h2 = at(0.3);
  for (let i = 0; i < n; i++) { const p = at((i + 1) * SPACING * 0.85); pts[i * 3] = p.x; pts[i * 3 + 1] = p.y; pts[i * 3 + 2] = p.z; }
  return { pts, head: [h.x, h.y, h.z], dir: [h.x - h2.x, (h.y - h2.y) * 0.15, h.z - h2.z + 0.4] };
}
