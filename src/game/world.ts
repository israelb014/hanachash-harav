// Builds the static scenery of a world: island ground, rim wall, cliff, outer landscape, sky, ambient particles.
import * as THREE from 'three';
import type { Obstacle } from '../core/game';
import { mulberry32 } from '../core/rng';
import { MB, rough } from './mb';
import { conePineModel, grassTuft, lanternModel, mesaModel, obstacleModel, rockModel, treeModel, volcanoModel } from './models';
import { hasProp, instanced, m4, propBox, single, type PropId } from './props';

/** CC0 model per obstacle kind (same height as the code-built one, so it matches the collision size). */
const OBSTACLE_PROP: Partial<Record<string, PropId>> = { stump: 'stump', cactus: 'cactus', pine: 'pine_snow' };

export interface Palette {
  bg: number; fog: number; skyTop: number; skyHorizon: number;
  ground: number; ground2: number; rim: number; rimCap: number; post: number; cliff: number; outer: number;
  hemiSky: number; hemiGround: number; hemi: number; moon: number; spot: number; spotColor: number;
  particles: { color: number; count: number; mode: 'firefly' | 'dust' | 'snow' | 'ember' };
}

export const PALETTES: Palette[] = [
  { bg: 0x0b1922, fog: 0x0e2230, skyTop: 0x050d18, skyHorizon: 0x163245, ground: 0x5b8f3e, ground2: 0x77a64a, rim: 0xaeb1a6, rimCap: 0xc4c6ba, post: 0x6b4a2a, cliff: 0x5a3d26, outer: 0x10241a,
    hemiSky: 0x9cc0e0, hemiGround: 0x2a3a20, hemi: 0.9, moon: 0.55, spot: 2.6, spotColor: 0xfff3d8, particles: { color: 0xd8ff6a, count: 70, mode: 'firefly' } },
  { bg: 0x2b2040, fog: 0x4a3150, skyTop: 0x1c1838, skyHorizon: 0xe08a5a, ground: 0xe0b46c, ground2: 0xeac584, rim: 0xc58a55, rimCap: 0xd9a06a, post: 0x8a5a32, cliff: 0xb37044, outer: 0x5b3d35,
    hemiSky: 0xffc8a0, hemiGround: 0x5a3a35, hemi: 1.1, moon: 0.7, spot: 3.0, spotColor: 0xfff0d0, particles: { color: 0xfff2c0, count: 40, mode: 'dust' } },
  { bg: 0x0a1630, fog: 0x15294a, skyTop: 0x050c20, skyHorizon: 0x1d4a6a, ground: 0xe6eef6, ground2: 0xf6f9fc, rim: 0xc9d8e6, rimCap: 0xffffff, post: 0x6a5a4a, cliff: 0x8fb3d1, outer: 0x1c2e4c,
    hemiSky: 0xa8c8ff, hemiGround: 0x30405a, hemi: 0.85, moon: 0.5, spot: 2.8, spotColor: 0xeaf4ff, particles: { color: 0xffffff, count: 160, mode: 'snow' } },
  { bg: 0x120806, fog: 0x2a1008, skyTop: 0x080303, skyHorizon: 0x4a1a0a, ground: 0x3a3332, ground2: 0x4a4140, rim: 0x2f2826, rimCap: 0x3d3432, post: 0x231c1a, cliff: 0x231c1a, outer: 0x3a1206,
    hemiSky: 0xffa070, hemiGround: 0x3a1a10, hemi: 0.9, moon: 0.35, spot: 3.2, spotColor: 0xffe2c8, particles: { color: 0xff8a2a, count: 110, mode: 'ember' } },
];

/** Low-poly ground disk: a jittered grid with the outer vertices pulled onto the circle (no gaps), faceted colors. */
function groundDisk(R: number, c1: number, c2: number, seed: number, bump = 0.05): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const seg = 30;
  const plane = new THREE.PlaneGeometry(R * 2, R * 2, seg, seg).rotateX(-Math.PI / 2);
  const p = plane.attributes.position as THREE.BufferAttribute;
  const cell = (R * 2) / seg;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r >= R - 0.01) { x *= R / r; z *= R / r; p.setXYZ(i, x, 0, z); continue; }
    x += (rng() - 0.5) * cell * 0.6; z += (rng() - 0.5) * cell * 0.6;
    const r2 = Math.hypot(x, z);
    if (r2 > R) { x *= R / r2; z *= R / r2; }
    p.setXYZ(i, x, (rng() - 0.5) * bump, z);
  }
  const g = plane.toNonIndexed();
  plane.dispose();
  g.deleteAttribute('uv');
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const A = new THREE.Color(c1), B = new THREE.Color(c2), C = new THREE.Color();
  for (let t = 0; t < pos.count; t += 3) {
    const cx = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3, cz = (pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3;
    const center = Math.max(0, 1 - Math.hypot(cx, cz) / (R * 0.55));
    C.copy(A).lerp(B, center * 0.6 + rng() * 0.25).multiplyScalar(0.94 + rng() * 0.12);
    for (let k = 0; k < 3; k++) { col[(t + k) * 3] = C.r; col[(t + k) * 3 + 1] = C.g; col[(t + k) * 3 + 2] = C.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function skyDome(top: number, horizon: number): THREE.Mesh {
  const g = new THREE.SphereGeometry(400, 16, 10);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const T = new THREE.Color(top), H = new THREE.Color(horizon), C = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 400;
    C.copy(H).lerp(T, Math.min(1, Math.max(0, (y + 0.05) * 2.2)));
    col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, depthWrite: false }));
  m.renderOrder = -10;
  return m;
}

/** Animated aurora ribbons for the snow sky (additive shader on an open cylinder band). */
function aurora(): THREE.Mesh {
  const g = new THREE.CylinderGeometry(300, 300, 120, 96, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uT; varying vec2 vUv;
      void main(){
        float x = vUv.x * 18.8496;
        float w = sin(x + uT * 0.35) * 0.08 + sin(x * 2.3 - uT * 0.5) * 0.04;
        float y = vUv.y - 0.35 - w;
        float band = smoothstep(0.0, 0.08, y) * smoothstep(0.55, 0.1, y);
        float rays = 0.55 + 0.45 * sin(vUv.x * 138.23 + sin(vUv.x * 31.416 + uT) * 2.0);
        vec3 c = mix(vec3(0.15, 0.95, 0.6), vec3(0.45, 0.35, 0.95), smoothstep(0.05, 0.5, y));
        gl_FragColor = vec4(c * band * rays * 0.5, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const m = new THREE.Mesh(g, mat);
  m.position.y = 22;
  m.renderOrder = -9;
  m.onBeforeRender = () => { mat.uniforms.uT.value = performance.now() / 1000; };
  return m;
}

function dotTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d')!;
  const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
export const DOT = dotTexture();

export class Ambient {
  points: THREE.Points;
  private vel: Float32Array;
  private base: Float32Array;
  constructor(private mode: Palette['particles']['mode'], color: number, count: number, private R: number) {
    const pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.base = new Float32Array(count);
    for (let i = 0; i < count; i++) this.reset(pos, i, true);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const size = mode === 'snow' ? 0.35 : mode === 'ember' ? 0.32 : mode === 'dust' ? 0.25 : 0.4;
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: DOT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.points.frustumCulled = false;
  }
  private reset(pos: Float32Array, i: number, init: boolean): void {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (this.R + 14);
    pos[i * 3] = Math.sin(a) * r; pos[i * 3 + 2] = Math.cos(a) * r;
    if (this.mode === 'snow') { pos[i * 3 + 1] = init ? Math.random() * 14 : 14; this.vel[i * 3 + 1] = -(1 + Math.random()); }
    else if (this.mode === 'ember') { pos[i * 3 + 1] = init ? Math.random() * 10 : -1; this.vel[i * 3 + 1] = 0.8 + Math.random() * 1.5; }
    else { pos[i * 3 + 1] = 0.5 + Math.random() * (this.mode === 'dust' ? 10 : 4); this.vel[i * 3 + 1] = 0; }
    this.vel[i * 3] = (Math.random() - 0.5) * 0.6; this.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
    this.base[i] = Math.random() * 10;
  }
  update(dt: number, t: number): void {
    const p = this.points.geometry.attributes.position as THREE.BufferAttribute;
    const a = p.array as Float32Array;
    for (let i = 0; i < p.count; i++) {
      a[i * 3] += (this.vel[i * 3] + Math.sin(t * 0.7 + this.base[i]) * 0.3) * dt;
      a[i * 3 + 1] += (this.vel[i * 3 + 1] + (this.mode === 'firefly' ? Math.sin(t * 1.3 + this.base[i]) * 0.25 : 0)) * dt;
      a[i * 3 + 2] += (this.vel[i * 3 + 2] + Math.cos(t * 0.6 + this.base[i]) * 0.3) * dt;
      if (a[i * 3 + 1] < -1 || a[i * 3 + 1] > 14) this.reset(a, i, false);
    }
    p.needsUpdate = true;
    if (this.mode === 'firefly') (this.points.material as THREE.PointsMaterial).opacity = 0.75 + Math.sin(t * 3) * 0.25;
  }
}

export interface WorldScene { group: THREE.Group; ambient: Ambient; palette: Palette; obstacleGroup: THREE.Group }

export function buildWorld(world: number, R: number, obstacles: Obstacle[], seed = 7): WorldScene {
  const pal = PALETTES[world];
  const group = new THREE.Group();
  const rng = mulberry32(seed + world * 101);
  group.add(skyDome(pal.skyTop, pal.skyHorizon));
  if (world === 2) group.add(aurora());

  // ---- island ground ----
  const st = new MB();
  if (world === 3) {
    // lava: dark hex tiles with glowing lava between them
    const lava = new THREE.Mesh(new THREE.CircleGeometry(R + 1.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6a12, fog: false }));
    lava.position.y = -0.08;
    group.add(lava);
    const hr = 1.45, w = hr * Math.sqrt(3);
    for (let row = -20; row <= 20; row++) for (let col = -20; col <= 20; col++) {
      const x = col * w + (row % 2 ? w / 2 : 0), z = row * hr * 1.5;
      if (Math.hypot(x, z) > R + 0.6) continue;
      const k = 0.97 + rng() * 0.04;
      st.add(new THREE.CylinderGeometry(hr * 0.93 * k, hr * 0.97 * k, 0.3, 6), rng() < 0.3 ? pal.ground2 : pal.ground, { x: x + (rng() - 0.5) * 0.15, y: -0.12 + rng() * 0.06, z, ry: (rng() - 0.5) * 0.06 }, 0.12);
    }
  } else {
    const g = groundDisk(R + 1.2, pal.ground, pal.ground2, seed + world, world === 1 ? 0.18 : 0.06);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    group.add(m);
  }
  // cliff under the island
  st.add(rough(new THREE.CylinderGeometry(R + 1.25, R - 5, 6, 28, 2, true), 0.04, seed), pal.cliff, { y: -3.35 }, 0.15);

  // ---- decorations on the island (no collision): grass, pebbles, ice patches ----
  for (let i = 0; i < 70; i++) {
    const a = rng() * Math.PI * 2, r = 2 + Math.sqrt(rng()) * (R - 2.5);
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < 1.8)) continue;
    if (world === 0) st.merge(grassTuft(i), { x, z, s: 0.8 + rng() * 0.6, ry: rng() * 6 });
    else if (world === 1 && i % 2 === 0) st.merge(rockModel(i, 0xc9a06a, 0.35 + rng() * 0.3), { x, z });
    else if (world === 1 && i % 5 === 1) st.merge(grassTuft(i, 0x9a9a52), { x, z, s: 0.7 });
    else if (world === 2 && i % 3 === 0) st.merge(rockModel(i, 0xb9cadb, 0.3 + rng() * 0.3), { x, z });
    else if (world === 3 && i % 3 === 0) st.merge(rockModel(i, 0x2a2423, 0.25 + rng() * 0.3), { x, z });
  }
  if (world === 2) {
    // frozen ponds
    for (let i = 0; i < 4; i++) {
      const a = rng() * Math.PI * 2, r = 5 + rng() * (R - 9);
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < 3.5)) continue;
      st.add(rough(new THREE.CylinderGeometry(2.4, 2.4, 0.04, 9), 0.25, i + 3), 0xa9d6ec, { x, y: 0.02, z, s: 0.7 + rng() * 0.5 }, 0.1);
    }
  }

  // ---- rim wall ----
  const N = Math.round((Math.PI * 2 * (R + 0.4)) / 1.7);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const x = Math.sin(a) * (R + 0.45), z = Math.cos(a) * (R + 0.45);
    if (i % 6 === 0) {
      st.add(new THREE.BoxGeometry(0.8, 1.25, 0.8), pal.post, { x, y: 0.62, z, ry: a }, 0.1);
      st.add(new THREE.BoxGeometry(0.9, 0.12, 0.9), pal.rimCap, { x, y: 1.28, z, ry: a }, 0.05);
    } else {
      st.add(new THREE.BoxGeometry(1.62, 0.85, 0.7), pal.rim, { x, y: 0.42, z, ry: a, sy: 0.9 + ((i * 7) % 3) * 0.06 }, 0.14);
      if (world === 2) st.add(new THREE.BoxGeometry(1.66, 0.16, 0.78), 0xffffff, { x, y: 0.88, z, ry: a }, 0.03);
      if (world === 3 && i % 2) st.addGlow(new THREE.BoxGeometry(0.06, 0.6, 0.72), 0xff7a1a, { x: Math.sin(a + 0.035) * (R + 0.45), y: 0.4, z: Math.cos(a + 0.035) * (R + 0.45), ry: a });
    }
  }

  // ---- outer landscape (lower ground ring + big props, fades into fog) ----
  const outerY = -4;
  const outer = new THREE.Mesh(new THREE.RingGeometry(R + 2, 160, 40, 3).rotateX(-Math.PI / 2),
    world === 3 ? new THREE.MeshBasicMaterial({ color: pal.outer }) : new THREE.MeshLambertMaterial({ color: pal.outer }));
  outer.position.y = outerY;
  group.add(outer);
  // outer landscape props: CC0 Quaternius trees / snowy pines / cacti / rocks where available (instanced), else code-built
  const inst = new Map<PropId, THREE.Matrix4[]>();
  const put = (id: PropId, x: number, z: number, h: number, ry: number) => {
    const b = propBox(id);
    const sc = h / Math.max(0.01, b.max.y - b.min.y);
    (inst.get(id) ?? inst.set(id, []).get(id)!).push(m4(x, outerY - b.min.y * sc, z, ry, sc));
  };
  const prop = (i: number) => {
    const a = rng() * Math.PI * 2;
    const r = R + 9 + rng() * 24;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    const s = 1.6 + rng() * 1.4;
    const ry = rng() * 6;
    if (world === 0) {
      const tree = (['tree_a', 'tree_b', 'tree_d'] as const)[i % 3];
      if (i % 3 && hasProp(tree)) put(tree, x, z, s * 4.2, ry);
      else st.merge(i % 3 ? treeModel(i, true) : conePineModel(i), { x, y: outerY, z, s: s * 1.5, ry });
    } else if (world === 1) {
      if (i % 4 === 1 && hasProp('cactus')) put('cactus', x, z, s * 2.6, ry);
      else if (i % 4 >= 2 && hasProp('rock_large')) put('rock_large', x, z, s * 1.6, ry);
      else st.merge(i % 4 === 0 ? mesaModel(i) : i % 4 === 1 ? obstacleModel('cactus') : rockModel(i, 0xb06a42, 3), { x, y: outerY, z, s: i % 4 === 0 ? s * 1.6 : s * 1.4, ry });
    } else if (world === 2) {
      if (i % 4 !== 3 && hasProp('pine_snow')) put('pine_snow', x, z, s * 4.6, ry);
      else if (i % 8 === 3 && hasProp('dead_tree_snow')) put('dead_tree_snow', x, z, s * 3.2, ry);
      else st.merge(i % 4 === 3 ? rockModel(i, 0x9fb6cc, 3) : conePineModel(i, true), { x, y: outerY, z, s: s * 1.5, ry });
    } else st.merge(i % 4 === 0 ? volcanoModel(i) : rockModel(i, 0x2a2322, 3), { x, y: outerY, z, s: i % 4 === 0 ? s * 1.2 : s, ry });
  };
  for (let i = 0; i < 46; i++) prop(i);
  // desert sandstone is orange-brown in the mockup; the CC0 rock is already that color
  for (const [id, ms] of inst) group.add(instanced(id, ms));
  // lanterns on the rim (snow + forest), like the mockups
  if (world === 2 || world === 0) {
    for (const a of [0.9, 2.6, 4.2, 5.5]) st.merge(lanternModel(), { x: Math.sin(a) * (R + 0.45), y: 1.34, z: Math.cos(a) * (R + 0.45), s: 0.9 });
  }
  group.add(st.build());

  // ---- obstacles ----
  const obstacleGroup = new THREE.Group();
  const heights = new Map<string, number>();
  obstacles.forEach((o, i) => {
    const pid = OBSTACLE_PROP[o.kind];
    if (pid && hasProp(pid)) {
      // CC0 model, scaled to the height of the code-built model it replaces
      let h = heights.get(o.kind);
      if (h === undefined) {
        const geo = obstacleModel(o.kind, 1).geometry();
        geo?.computeBoundingBox();
        h = geo ? geo.boundingBox!.max.y - geo.boundingBox!.min.y : 1.5;
        geo?.dispose();
        heights.set(o.kind, h);
      }
      const b = propBox(pid);
      const base = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / Math.max(0.01, b.max.y - b.min.y);
      const g = single(pid, Math.min(h * base, o.kind === 'stump' ? 2.1 : 2.4));
      g.position.set(o.x, 0, o.z);
      g.rotation.y = o.rot;
      g.scale.setScalar(o.scale);
      obstacleGroup.add(g);
      return;
    }
    const g = obstacleModel(o.kind, i + 1).build();
    g.position.set(o.x, 0, o.z);
    g.rotation.y = o.rot;
    g.scale.setScalar(o.scale);
    obstacleGroup.add(g);
  });
  group.add(obstacleGroup);

  const ambient = new Ambient(pal.particles.mode, pal.particles.color, pal.particles.count, R);
  group.add(ambient.points);
  return { group, ambient, palette: pal, obstacleGroup };
}
