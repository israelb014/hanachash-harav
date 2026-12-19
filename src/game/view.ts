// Three.js view: one renderer for everything; draws a Game (play / demo) with follow camera, lights, fx.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import type { Enemy, Food, Game } from '../core/game';
import { FOODS, type FoodKind } from '../core/levels';
import type { SkinDef } from '../core/skins';
import { SEG_R } from '../core/snake';
import { enemyModel, type EnemyParts, foodModel } from './models';
import { blobTexture, MAX_SEG, SnakeView } from './snakeView';
import { buildWorld, DOT, type WorldScene } from './world';

interface FoodVis { g: THREE.Group; model: THREE.Group; label: THREE.Sprite; halo: THREE.Sprite; shadow: THREE.Mesh; born: number }
interface EnemyVis { parts: EnemyParts; shadow: THREE.Mesh; halo?: THREE.Sprite }

const FOOD_HALO: Record<FoodKind, number> = { apple: 0xb8ff6a, watermelon: 0xff7a8a, berries: 0x9aa8ff };

class Particles {
  readonly points: THREE.Points;
  private pos: Float32Array; private col: Float32Array; private vel: Float32Array; private life: Float32Array; private base: Float32Array;
  private n = 0;
  constructor(private max = 500) {
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max); this.base = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.45, map: DOT, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.points.frustumCulled = false;
  }
  burst(x: number, y: number, z: number, color: number, count: number, speed = 5, up = 4): void {
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const i = this.n++ % this.max;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      this.vel[i * 3] = Math.sin(a) * s; this.vel[i * 3 + 1] = up * (0.4 + Math.random()); this.vel[i * 3 + 2] = Math.cos(a) * s;
      const j = 0.8 + Math.random() * 0.4;
      this.base[i * 3] = c.r * j; this.base[i * 3 + 1] = c.g * j; this.base[i * 3 + 2] = c.b * j;
      this.life[i] = 0.6 + Math.random() * 0.6;
    }
  }
  update(dt: number): void {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0; continue; }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= 9 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.05) { this.pos[i * 3 + 1] = 0.05; this.vel[i * 3 + 1] *= -0.4; }
      const f = Math.min(1, this.life[i] * 2);
      this.col[i * 3] = this.base[i * 3] * f; this.col[i * 3 + 1] = this.base[i * 3 + 1] * f; this.col[i * 3 + 2] = this.base[i * 3 + 2] * f;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

export type Quality = 'low' | 'medium' | 'high';

/** Software GL and old phone GPUs -> low; other phones and integrated GPUs -> medium; the rest -> high. */
export function detectQuality(r: THREE.WebGLRenderer): Quality {
  const gl = r.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
  const mobile = /android|iphone|ipad|mobile/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 4;
  if (/swiftshader|llvmpipe|software|softpipe|basic render/.test(gpu)) return 'low';
  if (mobile) return /mali-4|mali-t|adreno \(tm\) [3-5]\d\d|powervr|sgx/.test(gpu) || cores <= 4 ? 'low' : 'medium';
  if (/intel|uhd|hd graphics|iris|mali|adreno|apple gpu/.test(gpu) || cores <= 4) return 'medium';
  return 'high';
}

/** Last pass: per-world grading, vignette and a full-screen flash, after ACES tone mapping. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uVig: { value: 0.38 }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) },
    uSat: { value: 1.1 }, uContrast: { value: 1.05 }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1, 1, 1) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig,uSat,uContrast,uFlash; uniform vec3 uLift,uGain,uFlashColor; varying vec2 vUv;
    void main(){ vec4 c=texture2D(tDiffuse,vUv); vec3 col=c.rgb;
      col=(col-0.5)*uContrast+0.5;
      float l=dot(col,vec3(0.2126,0.7152,0.0722)); col=mix(vec3(l),col,uSat);
      col=col*uGain+uLift*(1.0-col);
      vec2 d=vUv-0.5; d.x*=1.3; float v=smoothstep(0.85,0.3,length(d)); col*=mix(1.0-uVig,1.0,v);
      col+=uFlashColor*uFlash*(0.6+0.4*v);
      gl_FragColor=vec4(clamp(col,0.0,1.0),c.a); }`,
};
/** Forest night (cool + warm lift), desert dusk (warm), snow night (cool, bright), lava (hot, contrasty). */
const GRADE = [
  { lift: [0.0, 0.015, 0.03], gain: [1.0, 1.04, 1.0], sat: 1.12, con: 1.05 },
  { lift: [0.03, 0.012, 0.0], gain: [1.06, 1.0, 0.92], sat: 1.1, con: 1.06 },
  { lift: [0.0, 0.012, 0.035], gain: [0.97, 1.0, 1.06], sat: 1.04, con: 1.04 },
  { lift: [0.03, 0.005, 0.0], gain: [1.08, 0.97, 0.88], sat: 1.15, con: 1.1 },
] as const;

/** AO from opaque geometry only (halos, labels, blob shadows and particles would leave dark squares). */
class OpaqueGTAOPass extends GTAOPass {
  private hid: THREE.Object3D[] = [];
  override render(...a: Parameters<GTAOPass['render']>): void {
    const hid = this.hid; hid.length = 0;
    this.scene.traverseVisible((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if ((o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite || (m && !Array.isArray(m) && (m.transparent || !m.depthWrite))) hid.push(o);
    });
    for (const o of hid) o.visible = false;
    super.render(...a);
    for (const o of hid) o.visible = true;
  }
}

const shadowsOn = (o: THREE.Object3D, cast = true) => o.traverse((c) => {
  const m = c as THREE.Mesh;
  if (!m.isMesh) return;
  const mat = m.material as THREE.Material;
  const lit = !(mat as THREE.MeshBasicMaterial).isMeshBasicMaterial && !mat.transparent;
  m.castShadow = cast && lit; m.receiveShadow = lit;
});

const labelCache = new Map<number, THREE.Texture>();
function labelTexture(points: number): THREE.Texture {
  let t = labelCache.get(points);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const x = c.getContext('2d')!;
  x.font = '800 44px Heebo, sans-serif';
  x.direction = 'ltr'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.strokeStyle = 'rgba(20,24,20,0.75)'; x.lineJoin = 'round';
  x.strokeText(`+${points}`, 64, 34);
  x.fillStyle = '#ffffff';
  x.fillText(`+${points}`, 64, 34);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  labelCache.set(points, t);
  return t;
}
export const clearLabelCache = () => labelCache.clear();

export class GameView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 500);
  private hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
  private moon = new THREE.DirectionalLight(0xbcd0ff, 0.5);
  private spot = new THREE.SpotLight(0xffffff, 3, 0, 0.62, 0.75, 0);
  private world: WorldScene | null = null;
  private worldIdx = -1;
  snake: SnakeView | null = null;
  private foods = new Map<number, FoodVis>();
  private enemies = new Map<number, EnemyVis>();
  private particles = new Particles();
  private pts = new Float32Array(MAX_SEG * 2);
  private pts3 = new Float32Array(MAX_SEG * 3);
  game: Game | null = null;
  mode: 'play' | 'demo' = 'demo';
  private camYaw = 0;
  private camPos = new THREE.Vector3(0, 20, -30);
  private camLook = new THREE.Vector3();
  private shake = 0;
  private time = 0;
  private skin: SkinDef | null = null;
  private blobMat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false });
  private blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  quality: Quality = 'high';
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private gtao: GTAOPass | null = null;
  private grade: ShaderPass | null = null;
  private flash = 0;
  private flashColor = new THREE.Color();
  private kick = 0;
  /** test hook (?res=0.5): render resolution override for software-rendered CI browsers */
  private resScale = Number(new URLSearchParams(location.search).get('res')) || 0;

  constructor(canvas: HTMLCanvasElement) {
    const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.add(this.hemi, this.moon, this.moon.target, this.spot, this.spot.target, this.particles.points);
    // key light from the upper left like the mockups; it casts the soft shadows
    this.moon.position.set(-16, 30, 12);
    const sc = this.moon.shadow.camera;
    sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 5; sc.far = 80;
    this.moon.shadow.bias = -0.0008; this.moon.shadow.normalBias = 0.03;
    this.setQuality(mobile ? 'medium' : 'high');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** low: no post, no shadow maps; medium: shadows + bloom + grading; high: + GTAO, 2048 shadows, full res. */
  setQuality(q: Quality): void {
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(this.resScale || (q === 'low' ? Math.min(1, dpr) : q === 'medium' ? Math.min(1.5, dpr) : Math.min(2, dpr)));
    const sh = q !== 'low';
    if (this.renderer.shadowMap.enabled !== sh) {
      this.renderer.shadowMap.enabled = sh;
      this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m)) m.needsUpdate = true; });
    }
    this.moon.castShadow = sh;
    const ms = q === 'high' ? 2048 : 1024;
    if (this.moon.shadow.mapSize.x !== ms) { this.moon.shadow.mapSize.set(ms, ms); this.moon.shadow.map?.dispose(); this.moon.shadow.map = null; }
    this.composer?.dispose(); this.composer = null; this.bloom = null; this.grade = null; this.gtao?.dispose(); this.gtao = null;
    if (q !== 'low') {
      const w = window.innerWidth, h = window.innerHeight;
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      if (q === 'high' && !this.resScale) {
        this.gtao = new OpaqueGTAOPass(this.scene, this.camera, w, h);
        this.gtao.blendIntensity = 0.8;
        this.gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.5, scale: 1.0, samples: 12 });
        this.composer.addPass(this.gtao);
      }
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.45, 0.86);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
      this.grade = new ShaderPass(GradeShader);
      this.composer.addPass(this.grade);
      this.applyGrade();
    }
    this.resize();
  }

  private applyGrade(): void {
    if (!this.grade || this.worldIdx < 0) return;
    const g = GRADE[this.worldIdx] ?? GRADE[0];
    const u = this.grade.uniforms;
    (u.uLift.value as THREE.Vector3).set(g.lift[0], g.lift[1], g.lift[2]);
    (u.uGain.value as THREE.Vector3).set(g.gain[0], g.gain[1], g.gain[2]);
    u.uSat.value = g.sat; u.uContrast.value = g.con;
    u.uVig.value = this.mode === 'demo' ? 0.45 : 0.36;
  }

  flashScreen(color: THREE.ColorRepresentation, strength: number): void {
    this.flashColor.set(color);
    this.flash = Math.max(this.flash, strength);
  }

  resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    if (this.bloom) this.bloom.resolution.set(w * (this.quality === 'medium' ? 0.5 : 1), h * (this.quality === 'medium' ? 0.5 : 1));
    this.camera.aspect = w / h;
    // narrow screens: wider vertical field so the arena still fits
    this.camera.fov = w / h < 1.4 ? 62 : 52;
    this.camera.updateProjectionMatrix();
  }

  /** Show a game (play or demo). Rebuilds the world scenery if the world changed or obstacles differ. */
  load(game: Game, skin: SkinDef, mode: 'play' | 'demo'): void {
    this.clearDynamic();
    this.game = game; this.mode = mode;
    const w = game.def.world;
    if (this.world) { this.scene.remove(this.world.group); disposeTree(this.world.group); }
    this.world = buildWorld(w, game.R, game.obstacles, game.def.seed);
    this.worldIdx = w;
    this.scene.add(this.world.group);
    const p = this.world.palette;
    this.scene.background = new THREE.Color(p.bg);
    this.scene.fog = new THREE.Fog(p.fog, mode === 'demo' ? 34 : 24, mode === 'demo' ? 95 : 70);
    this.hemi.color.set(p.hemiSky); this.hemi.groundColor.set(p.hemiGround); this.hemi.intensity = p.hemi * 1.05;
    // stronger key light than before: it now carries the soft shadows (ACES tone mapping compresses the highlights)
    this.moon.intensity = p.moon * 2.4;
    this.spot.color.set(p.spotColor); this.spot.intensity = p.spot * 0.8;
    shadowsOn(this.world.group);
    this.applyGrade();
    if (this.snake) { this.scene.remove(this.snake.group); this.snake.dispose(); }
    this.skin = skin;
    this.snake = new SnakeView(skin, w === 2);
    shadowsOn(this.snake.group);
    this.scene.add(this.snake.group);
    this.camYaw = game.snake.heading;
    this.shake = 0;
    this.placeCamera(1, true);
  }

  setSkin(skin: SkinDef): void { this.skin = skin; this.snake?.setSkin(skin); if (this.snake) shadowsOn(this.snake.group); }

  private clearDynamic(): void {
    for (const f of this.foods.values()) { this.scene.remove(f.g); }
    for (const e of this.enemies.values()) { this.scene.remove(e.parts.group, e.shadow); if (e.halo) this.scene.remove(e.halo); }
    this.foods.clear(); this.enemies.clear();
  }

  private addFood(f: Food): FoodVis {
    const g = new THREE.Group();
    const model = foodModel(f.kind, this.worldIdx).build();
    shadowsOn(model);
    g.add(model);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: FOOD_HALO[f.kind], transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    halo.scale.setScalar(2.4); halo.position.y = 0.5;
    g.add(halo);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(FOODS[f.kind].points), transparent: true, depthWrite: false, fog: false }));
    label.scale.set(1.5, 0.75, 1); label.position.y = 1.65;
    g.add(label);
    const shadow = new THREE.Mesh(this.blobGeo, this.blobMat);
    shadow.scale.set(1.3, 1, 1.3); shadow.position.y = 0.03; shadow.renderOrder = 1;
    g.add(shadow);
    g.position.set(f.x, 0, f.z);
    g.rotation.y = Math.random() * 6;
    this.scene.add(g);
    const v = { g, model, label, halo, shadow, born: this.time };
    this.foods.set(f.id, v);
    return v;
  }

  private addEnemy(e: Enemy): EnemyVis {
    const parts = enemyModel(e.kind);
    shadowsOn(parts.group);
    this.scene.add(parts.group);
    const shadow = new THREE.Mesh(this.blobGeo, this.blobMat);
    shadow.scale.setScalar(e.kind === 'bat' ? 1.4 : 2.2); shadow.renderOrder = 1;
    this.scene.add(shadow);
    let halo: THREE.Sprite | undefined;
    if (e.kind === 'eyes' || e.kind === 'bat') {
      halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: e.kind === 'eyes' ? 0xff2010 : 0xff7a1a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      halo.scale.setScalar(e.kind === 'eyes' ? 2.2 : 3);
      this.scene.add(halo);
    }
    const v = { parts, shadow, halo };
    this.enemies.set(e.id, v);
    return v;
  }

  eatFx(x: number, z: number, kind: FoodKind): void {
    const c = kind === 'apple' ? (this.worldIdx >= 2 ? 0xff5a4a : 0xb8ff5a) : kind === 'watermelon' ? 0xff5a6a : 0x8a9aff;
    this.particles.burst(x, 0.6, z, c, 26, 4.5, 4);
    this.particles.burst(x, 0.6, z, 0xfff2a0, 10, 3, 5);
    this.particles.burst(x, 0.3, z, c, 14, 1.2, 9);
    if (this.snake) this.snake.pulse = 1;
    this.kick = Math.max(this.kick, kind === 'apple' ? 0.35 : 0.6);
    this.flashScreen(c, kind === 'apple' ? 0.04 : 0.08);
  }
  deathFx(): void {
    if (!this.game || !this.skin) return;
    const s = this.game.snake;
    this.particles.burst(s.x, 0.6, s.z, this.skin.rainbow ? 0xff6af0 : this.skin.main, 50, 7, 6);
    this.particles.burst(s.x, 0.6, s.z, 0xffffff, 16, 5, 6);
    this.shake = 1;
    this.flashScreen(0xff3020, 0.3);
  }
  winFx(): void {
    if (!this.game) return;
    const s = this.game.snake;
    for (const c of [0xffd23a, 0x6aff7a, 0x6ad0ff, 0xff6ab0]) this.particles.burst(s.x, 1, s.z, c, 22, 6, 8);
    this.flashScreen(0xfff2c0, 0.25);
    this.kick = 1;
  }

  private placeCamera(dt: number, snap = false): void {
    const g = this.game;
    if (!g) return;
    const s = g.snake;
    if (this.mode === 'demo') {
      const a = this.time * 0.05;
      this.camPos.set(Math.sin(a) * 26, 15, Math.cos(a) * 26);
      this.camLook.set(0, -2, 0);
    } else {
      let diff = s.heading - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * Math.min(1, dt * 4.5);
      const narrow = this.camera.aspect < 1.4;
      // higher and further back than before, closer to the mockups' overview of the island (still follows the head)
      const back = narrow ? 14.5 : 13, up = narrow ? 17 : 14.5;
      const want = new THREE.Vector3(s.x - Math.sin(this.camYaw) * back, up, s.z - Math.cos(this.camYaw) * back);
      const look = new THREE.Vector3(s.x + Math.sin(this.camYaw) * 4, 0, s.z + Math.cos(this.camYaw) * 4);
      if (snap) { this.camPos.copy(want); this.camLook.copy(look); }
      else { this.camPos.lerp(want, Math.min(1, dt * 5)); this.camLook.lerp(look, Math.min(1, dt * 6)); }
    }
    this.camera.position.copy(this.camPos);
    // eat "kick": a short dip towards the look point (eased by the decay)
    if (this.kick > 0) {
      this.camera.position.lerp(this.camLook, 0.035 * this.kick * this.kick);
      this.kick = Math.max(0, this.kick - dt * 3);
    }
    if (this.shake > 0) {
      // smooth shake: detuned sines instead of white noise
      const k = this.shake * this.shake * 0.35, t = this.time;
      this.camera.position.x += Math.sin(t * 53) * k; this.camera.position.y += Math.sin(t * 41 + 1.7) * k; this.camera.position.z += Math.sin(t * 47 + 0.6) * k;
      this.shake = Math.max(0, this.shake - dt * 1.4);
    }
    this.camera.lookAt(this.camLook);
  }

  /** Sync visuals with the game state and draw. dt in seconds (one clock: performance.now). */
  frame(dt: number): void {
    this.time += dt;
    const g = this.game;
    if (g && this.snake && this.world) {
      const s = g.snake;
      // snake
      const n = s.segments(this.pts, Math.min(MAX_SEG, Math.ceil(s.shown)));
      for (let i = 0; i < n; i++) { this.pts3[i * 3] = this.pts[i * 2]; this.pts3[i * 3 + 1] = 0; this.pts3[i * 3 + 2] = this.pts[i * 2 + 1]; }
      const bob = g.status === 'dead' ? 0 : Math.sin(this.time * 9) * 0.02;
      this.snake.setPose(this.pts3, n, s.x, bob, s.z, s.dirX, 0, s.dirZ, this.time);
      // light follows the head
      this.spot.position.set(s.x - s.dirX * 1.5, 13, s.z - s.dirZ * 1.5);
      this.spot.target.position.set(s.x + s.dirX * 1.5, 0, s.z + s.dirZ * 1.5);
      if (this.mode === 'demo') { this.spot.angle = 0.75; }
      else this.spot.angle = 0.62;
      // food
      const alive = new Set<number>();
      for (const f of g.foods) {
        alive.add(f.id);
        const v = this.foods.get(f.id) ?? this.addFood(f);
        const age = this.time - v.born;
        const pop = Math.min(1, age * 3);
        v.model.scale.setScalar(pop * (1.25 + Math.sin(this.time * 3 + f.id) * 0.04));
        v.model.position.y = 0.12 + Math.sin(this.time * 2.5 + f.id) * 0.1;
        v.model.rotation.y += dt * 0.8;
        v.label.material.opacity = pop * 0.95;
        v.halo.material.opacity = 0.35 + Math.sin(this.time * 3 + f.id) * 0.12;
      }
      for (const [id, v] of this.foods) if (!alive.has(id)) { this.scene.remove(v.g); this.foods.delete(id); }
      // enemies
      for (const e of g.enemies) {
        const v = this.enemies.get(e.id) ?? this.addEnemy(e);
        const grp = v.parts.group;
        const em = Math.min(1, e.age / 1.2);
        const fly = e.kind === 'bat' ? 1.6 + Math.sin(this.time * 3) * 0.2 : 0;
        grp.position.set(e.x, fly - (1 - em) * 1.5, e.z);
        grp.rotation.y = e.heading;
        grp.scale.setScalar(Math.max(0.01, em) * (e.kind === 'eyes' ? 1.1 : 1.15));
        v.parts.anim(this.time + e.id, e.moving);
        v.shadow.position.set(e.x, 0.03, e.z);
        if (v.halo) { v.halo.position.set(e.x + Math.sin(e.heading) * 0.6, (e.kind === 'eyes' ? 1.2 : fly + 0.3), e.z + Math.cos(e.heading) * 0.6); v.halo.material.opacity = (e.fleeT > 0 ? 0.25 : 0.5) * em; }
      }
    }
    this.world?.ambient.update(dt, this.time);
    this.particles.update(dt);
    this.placeCamera(dt);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    if (this.grade) { this.grade.uniforms.uFlash.value = this.flash; (this.grade.uniforms.uFlashColor.value as THREE.Color).copy(this.flashColor); }
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  /** Screen position (CSS px) of a world point. */
  project(x: number, y: number, z: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
  }

  headScreen(): { x: number; y: number } | null {
    if (!this.game) return null;
    return this.project(this.game.snake.x, SEG_R * 2.5, this.game.snake.z);
  }
}

export function disposeTree(o: THREE.Object3D): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry && !m.userData.shared) m.geometry.dispose();
  });
}
