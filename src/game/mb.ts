// Model builder: low-poly parts with flat vertex colors, merged into one mesh (plus one unlit "glow" mesh).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Xf { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number; sx?: number; sy?: number; sz?: number }

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();
const sc = new THREE.Vector3();

export function xfMatrix(t: Xf, out = new THREE.Matrix4()): THREE.Matrix4 {
  e.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ');
  q.setFromEuler(e);
  v.set(t.x ?? 0, t.y ?? 0, t.z ?? 0);
  const s = t.s ?? 1;
  sc.set((t.sx ?? 1) * s, (t.sy ?? 1) * s, (t.sz ?? 1) * s);
  return out.compose(v, q, sc);
}

/** Prepare a geometry: non-indexed, transformed, flat color per vertex (optional per-vertex jitter). */
export function colored(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, t: Xf = {}, jitter = 0): THREE.BufferGeometry {
  let geo = g.index ? g.toNonIndexed() : g.clone();
  g.dispose();
  for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
  geo.applyMatrix4(xfMatrix(t, m4));
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    // one jitter per triangle keeps the faceted look
    const j = jitter ? 1 + (Math.random() - 0.5) * jitter : 1;
    for (let k = 0; k < 3 && i + k < n; k++) {
      col[(i + k) * 3] = c.r * j; col[(i + k) * 3 + 1] = c.g * j; col[(i + k) * 3 + 2] = c.b * j;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!geo.attributes.normal) geo.computeVertexNormals();
  return geo;
}

/** Randomly displace the vertices of a (indexed) geometry for a rocky low-poly look. */
export function rough(g: THREE.BufferGeometry, amt: number, seed = 1): THREE.BufferGeometry {
  const p = g.attributes.position;
  const map = new Map<string, number>();
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let o = map.get(key);
    if (o === undefined) { o = rnd(); map.set(key, o); }
    const f = 1 + o * amt;
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * (1 + o * amt * 0.6), p.getZ(i) * f);
  }
  p.needsUpdate = true;
  return g;
}

export const MAT = {
  solid: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
  glowFog: new THREE.MeshBasicMaterial({ vertexColors: true }),
};

export class MB {
  solid: THREE.BufferGeometry[] = [];
  glow: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, t: Xf = {}, jitter = 0.08): this {
    this.solid.push(colored(g, color, t, jitter));
    return this;
  }
  addGlow(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, t: Xf = {}): this {
    this.glow.push(colored(g, color, t, 0));
    return this;
  }
  /** Add everything from another builder, transformed. */
  merge(o: MB, t: Xf = {}): this {
    const mm = xfMatrix(t);
    for (const g of o.solid) this.solid.push(g.clone().applyMatrix4(mm));
    for (const g of o.glow) this.glow.push(g.clone().applyMatrix4(mm));
    return this;
  }
  build(solidMat: THREE.Material = MAT.solid, glowMat: THREE.Material = MAT.glow): THREE.Group {
    const grp = new THREE.Group();
    if (this.solid.length) {
      const m = new THREE.Mesh(mergeGeometries(this.solid), solidMat);
      grp.add(m);
    }
    if (this.glow.length) {
      const m = new THREE.Mesh(mergeGeometries(this.glow), glowMat);
      m.name = 'glow';
      grp.add(m);
    }
    return grp;
  }
  geometry(): THREE.BufferGeometry | null { return this.solid.length ? mergeGeometries(this.solid) : null; }
}
