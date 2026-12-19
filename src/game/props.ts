// CC0 low-poly nature models by Quaternius (see CREDITS.md), embedded as data URLs so they load the same
// on the web, in Electron (file://) and in the APK.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import tree_a from '../models/tree_a.glb?inline';
import tree_b from '../models/tree_b.glb?inline';
import tree_d from '../models/tree_d.glb?inline';
import pine_snow from '../models/pine_snow.glb?inline';
import cactus from '../models/cactus.glb?inline';
import cactus_flowers from '../models/cactus_flowers.glb?inline';
import stump from '../models/stump.glb?inline';
import rock_moss from '../models/rock_moss.glb?inline';
import bush_berries from '../models/bush_berries.glb?inline';
import rock_large from '../models/rock_large.glb?inline';
import dead_tree_snow from '../models/dead_tree_snow.glb?inline';

const SRC = { tree_a, tree_b, tree_d, pine_snow, cactus, cactus_flowers, stump, rock_moss, bush_berries, rock_large, dead_tree_snow };
export type PropId = keyof typeof SRC;

interface Part { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }
const parts: Partial<Record<PropId, Part[]>> = {};
const boxes: Partial<Record<PropId, THREE.Box3>> = {};

export async function loadProps(): Promise<void> {
  const loader = new GLTFLoader();
  await Promise.all((Object.keys(SRC) as PropId[]).map(async (id) => {
    try {
      const g = await loader.loadAsync(SRC[id]);
      g.scene.updateMatrixWorld(true);
      const out: Part[] = [];
      const box = new THREE.Box3();
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
        geo.computeBoundingBox(); box.union(geo.boundingBox!);
        const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
        if (mats.length === 1) out.push({ geo, mat: mats[0] });
        else for (const gr of geo.groups) { const sub = geo.clone(); sub.clearGroups(); sub.setDrawRange(gr.start, gr.count); out.push({ geo: sub, mat: mats[gr.materialIndex ?? 0] }); }
      });
      // matte, faceted look to sit with the code-built low-poly models
      for (const p of out) { p.mat.flatShading = true; p.mat.metalness = 0; p.mat.roughness = Math.max(0.75, p.mat.roughness); p.mat.needsUpdate = true; }
      parts[id] = out;
      boxes[id] = box;
    } catch { parts[id] = []; }
  }));
}

export const hasProp = (id: PropId): boolean => !!parts[id]?.length;
export const propBox = (id: PropId): THREE.Box3 => boxes[id]?.clone() ?? new THREE.Box3();

export const m4 = (x: number, y: number, z: number, ry = 0, s: number | THREE.Vector3 = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : s);

/** Instanced copies of a model (one InstancedMesh per sub-mesh). `tint` optionally recolors materials by name. */
export function instanced(id: PropId, matrices: THREE.Matrix4[], tint?: (name: string, m: THREE.MeshStandardMaterial) => THREE.Material | void): THREE.Group {
  const g = new THREE.Group();
  if (!matrices.length) return g;
  for (const p of parts[id] ?? []) {
    const mat = tint?.(p.mat.name, p.mat) ?? p.mat;
    const im = new THREE.InstancedMesh(p.geo, mat, matrices.length);
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.computeBoundingSphere();
    im.castShadow = true; im.receiveShadow = true;
    im.userData.shared = true;
    g.add(im);
  }
  return g;
}

/** A single copy (sharing geometry/materials) sized so its footprint is `diameter` wide, standing on y=0. */
export function single(id: PropId, diameter: number): THREE.Group {
  const g = new THREE.Group();
  const b = propBox(id);
  if (b.isEmpty()) return g;
  const s = diameter / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  for (const p of parts[id] ?? []) {
    const m = new THREE.Mesh(p.geo, p.mat);
    m.position.set(-cx * s, -b.min.y * s, -cz * s);
    m.scale.setScalar(s);
    m.castShadow = true; m.receiveShadow = true;
    m.userData.shared = true;
    g.add(m);
  }
  return g;
}
