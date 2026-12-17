// Low-poly models built in code, colored after design/assets and the mockups. Forward = +z, up = +y.
import * as THREE from 'three';
import type { FoodKind } from '../core/levels';
import type { EnemyKind, ObstacleKind } from '../core/game';
import { MB, rough } from './mb';

const ico = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 7) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r: number, h: number, seg = 7) => new THREE.ConeGeometry(r, h, seg);

// ---------- food ----------
export function foodModel(kind: FoodKind, world = 0): MB {
  const m = new MB();
  if (kind === 'apple') {
    // green apple (asset) in forest/desert, red apple in snow/lava like the mockups
    const c = world >= 2 ? 0xd83a2c : 0x8fd13f;
    m.add(ico(0.42, 1), c, { y: 0.42, sy: 0.92 }, 0.12);
    m.add(ico(0.2, 0), world >= 2 ? 0xf06a52 : 0xc5ec6a, { x: -0.16, y: 0.55, z: 0.22, s: 0.9 }, 0);
    m.add(cyl(0.035, 0.045, 0.28, 5), 0x6b4423, { y: 0.88, rz: 0.2 });
    m.add(new THREE.SphereGeometry(0.16, 5, 3), 0x3f9b2e, { x: 0.14, y: 0.9, sx: 1.4, sy: 0.25, sz: 0.7, rz: -0.4 });
  } else if (kind === 'watermelon') {
    // a slice standing up: green rind, white band, red flesh with seeds
    const slice = (r: number, t: number, c: number, z = 0) => m.add(new THREE.CylinderGeometry(r, r, t, 12, 1, false, Math.PI / 2, Math.PI), c, { y: 0.02, z, rx: Math.PI / 2 }, 0.05);
    slice(0.62, 0.28, 0x3d8f2f);
    slice(0.56, 0.3, 0xeef3c8);
    slice(0.5, 0.32, 0xec4a4f);
    for (let i = 0; i < 6; i++) {
      const a = -0.9 + i * 0.36;
      m.add(box(0.05, 0.08, 0.03), 0x2a1a12, { x: Math.sin(a) * 0.3, y: 0.02 + Math.cos(a) * 0.28, z: 0.17 * (i % 2 ? 1 : -1), rz: -a });
    }
  } else {
    // forest berries: blueberries + raspberries + leaves
    const blue = [[-0.2, 0.22, 0.05], [0.05, 0.22, -0.18], [-0.05, 0.45, -0.05]];
    for (const [x, y, z] of blue) {
      m.add(ico(0.2, 1), 0x3d4fb8, { x, y, z }, 0.15);
      m.add(cyl(0.05, 0.07, 0.04, 5), 0x1c2466, { x, y: y + 0.19, z });
    }
    const red = [[0.22, 0.24, 0.1], [0.12, 0.26, 0.28]];
    for (const [x, y, z] of red) m.add(rough(ico(0.21, 1), 0.25, 7), 0xd8324a, { x, y, z }, 0.2);
    m.add(new THREE.SphereGeometry(0.2, 5, 3), 0x3c9a35, { x: 0, y: 0.6, z: 0.1, sx: 1.5, sy: 0.2, sz: 0.8, rz: 0.4 });
    m.add(new THREE.SphereGeometry(0.18, 5, 3), 0x4caf3f, { x: 0.2, y: 0.55, z: -0.05, sx: 1.4, sy: 0.2, sz: 0.7, rz: -0.5, ry: 1 });
  }
  return m;
}

// ---------- obstacles ----------
export function obstacleModel(kind: ObstacleKind, seed = 1): MB {
  const m = new MB();
  switch (kind) {
    case 'wall': {
      // light stone bricks in offset rows (mockup 03), length ~3.2 along x
      const L = 3.2, rows = 4, bw = 0.62, bh = 0.34, d = 0.7;
      for (let r = 0; r < rows; r++) {
        const off = r % 2 ? bw / 2 : 0;
        for (let x = -L / 2 + off; x < L / 2 - 0.05; x += bw) {
          const w = Math.min(bw, L / 2 - x) - 0.04;
          if (w < 0.15) continue;
          const c = (r + Math.round(x * 3)) % 3 === 0 ? 0xd8d4c8 : 0xe9e6dc;
          m.add(box(w, bh - 0.04, d), c, { x: x + w / 2, y: 0.17 + r * bh, z: ((r * 7 + Math.round(x * 5)) % 3) * 0.02 }, 0.05);
        }
      }
      m.add(box(L + 0.1, 0.08, d + 0.12), 0xa9a293, { y: 0.02 });
      break;
    }
    case 'stump': {
      m.add(cyl(0.72, 0.85, 0.9, 9), 0x7a4a26, { y: 0.45 }, 0.12);
      m.add(cyl(0.66, 0.66, 0.04, 9), 0xd8a868, { y: 0.92 }, 0);
      m.add(cyl(0.45, 0.45, 0.05, 9), 0xc08848, { y: 0.93 }, 0);
      m.add(cyl(0.22, 0.22, 0.06, 9), 0xd8a868, { y: 0.94 }, 0);
      for (let i = 0; i < 4; i++) {
        const a = i * 1.6 + 0.3;
        m.add(cone(0.22, 0.7, 5), 0x6d4020, { x: Math.sin(a) * 0.8, y: 0.12, z: Math.cos(a) * 0.8, rx: Math.PI / 2 - 0.4, ry: a, s: 1 });
      }
      m.add(new THREE.SphereGeometry(0.2, 5, 3), 0x4f9a35, { x: 0.5, y: 0.08, z: 0.7, sy: 0.4 });
      break;
    }
    case 'cactus': {
      const g = 0x4f9b3a;
      m.add(cyl(0.32, 0.36, 2.0, 8), g, { y: 1.0 }, 0.1);
      m.add(ico(0.32, 1), g, { y: 2.0, sy: 0.8 });
      m.add(cyl(0.18, 0.2, 0.7, 7), g, { x: 0.45, y: 0.95, rz: Math.PI / 2 });
      m.add(cyl(0.18, 0.18, 0.8, 7), g, { x: 0.72, y: 1.3 });
      m.add(ico(0.18, 0), g, { x: 0.72, y: 1.7 });
      m.add(cyl(0.16, 0.18, 0.55, 7), g, { x: -0.4, y: 1.25, rz: Math.PI / 2 });
      m.add(cyl(0.16, 0.16, 0.6, 7), g, { x: -0.62, y: 1.5 });
      m.add(ico(0.16, 0), g, { x: -0.62, y: 1.8 });
      m.add(ico(0.12, 0), 0xf06a8a, { y: 2.3 }, 0);
      for (let i = 0; i < 8; i++) m.add(box(0.03, 0.03, 0.12), 0xf2e8c0, { x: Math.sin(i * 0.8) * 0.33, y: 0.4 + i * 0.2, z: Math.cos(i * 0.8) * 0.33, ry: i * 0.8 });
      break;
    }
    case 'bones': {
      const b = 0xefe6cf;
      // spine along x with ribs, skull at one end (asset + mockup 04)
      m.add(cyl(0.08, 0.08, 2.4, 5), b, { y: 0.35, rz: Math.PI / 2 });
      for (let i = 0; i < 6; i++) {
        const x = -0.9 + i * 0.36;
        const s = 1 - Math.abs(i - 2.5) * 0.08;
        m.add(new THREE.TorusGeometry(0.42 * s, 0.05, 4, 8, Math.PI), b, { x, y: 0.35, rx: 0, ry: Math.PI / 2, rz: 0, sy: 1 });
      }
      m.add(ico(0.36, 1), b, { x: 1.35, y: 0.32, sx: 1.2, sy: 0.8 });
      m.add(box(0.36, 0.22, 0.4), b, { x: 1.75, y: 0.2 });
      m.add(ico(0.08, 0), 0x2b2118, { x: 1.55, y: 0.42, z: 0.22 }, 0);
      m.add(ico(0.08, 0), 0x2b2118, { x: 1.55, y: 0.42, z: -0.22 }, 0);
      m.add(cone(0.07, 0.6, 5), b, { x: 1.2, y: 0.62, z: 0.3, rx: -0.9 });
      m.add(cone(0.07, 0.6, 5), b, { x: 1.2, y: 0.62, z: -0.3, rx: 0.9 });
      m.add(cyl(0.05, 0.05, 0.6, 5), b, { x: -1.5, y: 0.08, z: 0.4, rz: Math.PI / 2, ry: 0.6 });
      break;
    }
    case 'pine': {
      m.add(cyl(0.16, 0.22, 0.7, 6), 0x6b4226, { y: 0.35 });
      const tiers = [[1.0, 1.0, 0.9], [0.8, 0.9, 1.55], [0.58, 0.8, 2.15], [0.36, 0.65, 2.65]];
      for (const [r, h, y] of tiers) {
        m.add(cone(r, h, 8), 0x2f6b48, { y }, 0.1);
        m.add(cone(r * 0.82, h * 0.45, 8), 0xf4f8ff, { y: y + h * 0.3 }, 0.04);
      }
      break;
    }
    case 'icerock': {
      m.add(rough(ico(0.85, 0), 0.35, seed), 0x9fb6cc, { y: 0.45, sy: 0.85 }, 0.15);
      m.add(rough(ico(0.5, 0), 0.3, seed + 3), 0xb7cadc, { x: 0.65, y: 0.25, z: 0.3 }, 0.15);
      m.add(rough(ico(0.62, 0), 0.2, seed + 5), 0xf5f9ff, { y: 0.92, sy: 0.4 }, 0.05);
      break;
    }
    case 'lavarock': {
      const g = rough(ico(0.9, 1), 0.3, seed);
      m.add(g, 0x37302e, { y: 0.6, sy: 0.85 }, 0.25);
      // glowing cracks: thin emissive slabs poking out of the rock
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3 + seed;
        m.addGlow(box(0.06, 0.7, 0.5), i % 2 ? 0xff8a1e : 0xffb52e, { x: Math.sin(a) * 0.72, y: 0.55 + (i % 3) * 0.12, z: Math.cos(a) * 0.72, ry: a, rz: 0.3 * (i % 2 ? 1 : -1) });
      }
      break;
    }
  }
  return m;
}

// ---------- enemies ----------
const WING_SOLID = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
const WING_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
export interface EnemyParts { group: THREE.Group; anim: (t: number, moving: number) => void }

export function enemyModel(kind: EnemyKind): EnemyParts {
  const group = new THREE.Group();
  const add = (mb: MB, t?: (o: THREE.Group) => void) => { const g = mb.build(); t?.(g); group.add(g); return g; };
  if (kind === 'eyes') {
    // a shadow creature: dark furry shape, glowing red eyes
    const body = new MB();
    body.add(rough(ico(0.8, 1), 0.3, 3), 0x15151c, { y: 0.8, sy: 1.1 }, 0.2);
    body.add(cone(0.25, 0.6, 4), 0x15151c, { x: 0.45, y: 1.65, rz: -0.3 });
    body.add(cone(0.25, 0.6, 4), 0x15151c, { x: -0.45, y: 1.65, rz: 0.3 });
    const b = add(body);
    const eyes = new MB();
    eyes.addGlow(new THREE.SphereGeometry(0.2, 8, 5), 0xff2a1a, { x: 0.3, y: 1.12, z: 0.86, sy: 0.55, sz: 0.5, rz: -0.35 });
    eyes.addGlow(new THREE.SphereGeometry(0.2, 8, 5), 0xff2a1a, { x: -0.3, y: 1.12, z: 0.86, sy: 0.55, sz: 0.5, rz: 0.35 });
    eyes.addGlow(new THREE.SphereGeometry(0.07, 6, 4), 0xffe0a0, { x: 0.3, y: 1.13, z: 0.95 });
    eyes.addGlow(new THREE.SphereGeometry(0.07, 6, 4), 0xffe0a0, { x: -0.3, y: 1.13, z: 0.95 });
    const e = add(eyes);
    return { group, anim: (t) => { b.position.y = Math.sin(t * 3) * 0.08; e.position.y = b.position.y; e.scale.y = Math.sin(t * 0.7) > 0.97 ? 0.1 : 1; } };
  }
  if (kind === 'scorpion') {
    const c = 0x4a2a4a, d = 0x34203a;
    const body = new MB();
    body.add(ico(0.5, 1), c, { y: 0.35, sx: 0.9, sy: 0.55, sz: 1.2 }, 0.1);
    body.add(ico(0.3, 1), d, { y: 0.35, z: 0.65, sx: 1, sy: 0.6 });
    for (const s of [1, -1]) {
      body.add(cyl(0.06, 0.06, 0.6, 5), d, { x: s * 0.45, y: 0.35, z: 0.8, rz: Math.PI / 2, ry: s * 0.6 });
      body.add(ico(0.18, 0), c, { x: s * 0.7, y: 0.38, z: 1.1, sx: 0.8, sz: 1.5 });
      body.add(cone(0.08, 0.3, 4), d, { x: s * 0.62, y: 0.38, z: 1.4, rx: Math.PI / 2 });
      body.add(cone(0.08, 0.3, 4), d, { x: s * 0.8, y: 0.38, z: 1.35, rx: Math.PI / 2 });
      body.addGlow(ico(0.05, 0), 0xff5adc, { x: s * 0.12, y: 0.55, z: 0.85 });
    }
    const b = add(body);
    const legs: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) for (const s of [1, -1]) {
      const l = new MB().add(cyl(0.04, 0.04, 0.8, 4), d, { x: s * 0.35, y: 0, rz: s * 1.1 });
      const g = add(l, (o) => { o.position.set(s * 0.3, 0.32, 0.3 - i * 0.28); });
      legs.push(g);
    }
    const tail = new MB();
    const segs = 6;
    for (let i = 0; i < segs; i++) {
      const a = (i / (segs - 1)) * Math.PI * 0.95;
      tail.add(ico(0.17 - i * 0.012, 0), c, { y: 0.45 + Math.sin(a) * 0.9, z: -0.6 - Math.sin(a * 0.5) * 0.5 + (1 - Math.cos(a)) * 0.05 - (i > 3 ? (i - 3) * -0.15 : 0) });
    }
    tail.add(cone(0.1, 0.35, 5), 0xb04ab0, { y: 1.3, z: -0.25, rx: 2.4 });
    tail.addGlow(ico(0.06, 0), 0xff5adc, { y: 1.4, z: -0.15 });
    const tl = add(tail);
    return { group, anim: (t, mv) => {
      legs.forEach((g, i) => { g.rotation.x = Math.sin(t * 14 + i) * 0.35 * (mv > 0 ? 1 : 0.2); });
      tl.rotation.x = Math.sin(t * 2) * 0.12; b.position.y = Math.abs(Math.sin(t * 7)) * 0.03;
    } };
  }
  if (kind === 'wolf') {
    const c = 0x9aa3ad, d = 0x6d757f, w = 0xe3e7ec;
    const body = new MB();
    body.add(rough(ico(0.5, 1), 0.12, 5), c, { y: 0.95, sx: 0.75, sy: 0.75, sz: 1.5 }, 0.1);
    body.add(ico(0.4, 1), w, { y: 0.8, z: 0.45, sx: 0.7, sy: 0.6 });
    // head
    body.add(ico(0.34, 1), c, { y: 1.35, z: 0.85 }, 0.1);
    body.add(box(0.26, 0.2, 0.42), d, { y: 1.25, z: 1.18 });
    body.add(ico(0.06, 0), 0x111111, { y: 1.3, z: 1.4 });
    body.add(cone(0.11, 0.3, 4), d, { x: 0.17, y: 1.68, z: 0.78 });
    body.add(cone(0.11, 0.3, 4), d, { x: -0.17, y: 1.68, z: 0.78 });
    body.addGlow(ico(0.06, 0), 0x6fe8ff, { x: 0.14, y: 1.42, z: 1.12 });
    body.addGlow(ico(0.06, 0), 0x6fe8ff, { x: -0.14, y: 1.42, z: 1.12 });
    const b = add(body);
    const legs: THREE.Group[] = [];
    for (const [x, z] of [[0.22, 0.5], [-0.22, 0.5], [0.22, -0.5], [-0.22, -0.5]]) {
      const l = new MB().add(cyl(0.08, 0.06, 0.75, 5), d, { y: -0.37 });
      legs.push(add(l, (o) => o.position.set(x, 0.75, z)));
    }
    const tail = add(new MB().add(cone(0.14, 0.8, 5), c, { y: 0, z: -0.35, rx: -Math.PI / 2 - 0.5 }), (o) => o.position.set(0, 1.05, -0.65));
    return { group, anim: (t, mv) => {
      const k = mv > 0 ? 1 : 0.15;
      legs.forEach((g, i) => { g.rotation.x = Math.sin(t * 10 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.5 * k; });
      tail.rotation.y = Math.sin(t * 6) * 0.3; b.position.y = Math.abs(Math.sin(t * 10)) * 0.05 * k;
    } };
  }
  // fire bat
  const body = new MB();
  body.add(ico(0.38, 1), 0x2a1c1c, { sy: 1.1 }, 0.1);
  body.add(cone(0.12, 0.3, 4), 0x2a1c1c, { x: 0.18, y: 0.45 });
  body.add(cone(0.12, 0.3, 4), 0x2a1c1c, { x: -0.18, y: 0.45 });
  body.addGlow(ico(0.08, 0), 0xffd23a, { x: 0.13, y: 0.12, z: 0.33 });
  body.addGlow(ico(0.08, 0), 0xffd23a, { x: -0.13, y: 0.12, z: 0.33 });
  const b = add(body);
  const wing = (s: number) => {
    const mb = new MB();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(1.4, 0.5); shape.lineTo(1.2, -0.1); shape.lineTo(0.9, -0.05); shape.lineTo(0.7, -0.35); shape.lineTo(0.45, -0.15); shape.lineTo(0.2, -0.35); shape.lineTo(0, -0.2);
    const g = new THREE.ShapeGeometry(shape);
    mb.addGlow(g, 0xff7a1a, { sx: s, rx: -Math.PI / 2 });
    mb.add(cyl(0.03, 0.03, 1.4, 4), 0x2a1c1c, { x: s * 0.7, y: 0.02, z: -0.25, rz: Math.PI / 2, ry: s * 0.35 });
    return mb.build(WING_SOLID, WING_GLOW);
  };
  const wl = wing(1), wr = wing(-1);
  wl.position.set(0.25, 0.1, 0); wr.position.set(-0.25, 0.1, 0);
  group.add(wl, wr);
  const flame = new MB();
  for (let i = 0; i < 3; i++) flame.addGlow(cone(0.12, 0.45, 5), i ? 0xffb43a : 0xff6a1a, { x: (i - 1) * 0.12, y: 0.55, z: -0.05 });
  const fl = add(flame);
  return { group, anim: (t) => {
    const f = Math.sin(t * 16) * 0.7;
    wl.rotation.z = f; wr.rotation.z = -f;
    group.children[0].position.y = 0; b.position.y = Math.sin(t * 16) * 0.05;
    fl.scale.y = 0.8 + Math.sin(t * 23) * 0.25;
  } };
}

// ---------- decoration (outside the arena, never collides) ----------
export function treeModel(seed: number, dark = false): MB {
  const m = new MB();
  const h = 2.2 + (seed % 5) * 0.35;
  m.add(cyl(0.22, 0.34, h, 6), 0x5c3a22, { y: h / 2 }, 0.1);
  const leaf = dark ? 0x23502f : 0x3b7d35;
  m.add(rough(ico(1.3, 0), 0.3, seed), leaf, { y: h + 0.5, s: 1.0 }, 0.15);
  m.add(rough(ico(1.0, 0), 0.3, seed + 1), dark ? 0x2b5f36 : 0x4b9440, { x: 0.7, y: h + 0.1, z: 0.3 }, 0.15);
  m.add(rough(ico(0.9, 0), 0.3, seed + 2), leaf, { x: -0.6, y: h + 0.2, z: -0.4 }, 0.15);
  return m;
}
export function conePineModel(seed: number, snow = false): MB {
  const m = new MB();
  const s = 0.9 + (seed % 4) * 0.15;
  m.add(cyl(0.18, 0.25, 0.8, 6), 0x5c3a22, { y: 0.4 * s, s });
  for (let i = 0; i < 3; i++) {
    m.add(cone((1.2 - i * 0.3) * s, 1.3 * s, 7), snow ? 0x2f6b48 : 0x2a5d36, { y: (1.2 + i * 0.75) * s }, 0.12);
    if (snow) m.add(cone((0.95 - i * 0.25) * s, 0.55 * s, 7), 0xf4f8ff, { y: (1.55 + i * 0.75) * s }, 0.04);
  }
  return m;
}
export function rockModel(seed: number, color = 0x7d828a, s = 1): MB {
  return new MB().add(rough(ico(0.6 * s, 0), 0.4, seed), color, { y: 0.25 * s, sy: 0.7 }, 0.15);
}
export function mesaModel(seed: number): MB {
  const m = new MB();
  m.add(rough(cyl(2.2, 3.0, 3.5, 7), 0.15, seed), 0xb8673f, { y: 1.75 }, 0.1);
  m.add(rough(cyl(2.3, 2.3, 0.4, 7), 0.15, seed + 1), 0xd38a55, { y: 3.6 }, 0.08);
  return m;
}
export function volcanoModel(seed: number): MB {
  const m = new MB();
  m.add(rough(cyl(0.9, 3.2, 4.5, 8, ), 0.18, seed), 0x2c2524, { y: 2.25 }, 0.2);
  m.addGlow(cyl(0.75, 0.75, 0.1, 8), 0xff7a1a, { y: 4.48 });
  for (let i = 0; i < 4; i++) {
    const a = seed + i * 1.6;
    m.addGlow(box(0.18, 3.2, 0.08), 0xff8a1e, { x: Math.sin(a) * 1.7, y: 2.2, z: Math.cos(a) * 1.7, ry: a, rx: Math.cos(a) * 0.3, rz: -Math.sin(a) * 0.3 });
  }
  return m;
}
export function grassTuft(seed: number, color = 0x5ea83e): MB {
  const m = new MB();
  for (let i = 0; i < 4; i++) {
    const a = seed + i * 1.7;
    m.add(cone(0.06, 0.45 + (i % 2) * 0.15, 3), color, { x: Math.sin(a) * 0.1, y: 0.22, z: Math.cos(a) * 0.1, rx: Math.sin(a) * 0.35, rz: Math.cos(a) * 0.35 }, 0.15);
  }
  return m;
}
export function lanternModel(): MB {
  const m = new MB();
  m.add(box(0.36, 0.08, 0.36), 0x3a2a1a, { y: 0.6 });
  m.add(box(0.36, 0.08, 0.36), 0x3a2a1a, { y: 0.05 });
  m.addGlow(box(0.28, 0.5, 0.28), 0xffc85a, { y: 0.33 });
  m.add(cone(0.28, 0.25, 4), 0x3a2a1a, { y: 0.75, ry: Math.PI / 4 });
  return m;
}
