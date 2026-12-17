// Pure game simulation (no rendering): snake, food, obstacles, enemies, hunger, score, win/lose.
import { ARENA_RADIUS, FOODS, type FoodKind, level, type LevelDef, START_LENGTH, WORLDS } from './levels';
import { mulberry32, type Rng } from './rng';
import { HEAD_R, Snake } from './snake';

export type ObstacleKind = 'wall' | 'stump' | 'cactus' | 'bones' | 'pine' | 'icerock' | 'lavarock';
export interface Obstacle { kind: ObstacleKind; x: number; z: number; rot: number; scale: number; ax: number; az: number; bx: number; bz: number; r: number }
export interface Food { id: number; kind: FoodKind; x: number; z: number; age: number }
export type EnemyKind = 'eyes' | 'scorpion' | 'wolf' | 'bat';
export interface Enemy { id: number; kind: EnemyKind; x: number; z: number; heading: number; fleeT: number; age: number; moving: number }
export type DeathReason = 'wall' | 'obstacle' | 'self' | 'enemy' | 'hunger';
export type GameEvent =
  | { type: 'eat'; kind: FoodKind; x: number; z: number; points: number }
  | { type: 'die'; reason: DeathReason }
  | { type: 'win' }
  | { type: 'spawn'; enemy: Enemy }
  | { type: 'food'; food: Food };

export const FOOD_R = 0.55;
export const ENEMY_R = 0.75;
const OBSTACLE_SHAPES: Record<ObstacleKind, { r: number; half: number }> = {
  wall: { r: 0.55, half: 1.5 },
  stump: { r: 0.85, half: 0 },
  cactus: { r: 0.6, half: 0 },
  bones: { r: 0.65, half: 1.1 },
  pine: { r: 0.85, half: 0 },
  icerock: { r: 1.0, half: 0 },
  lavarock: { r: 0.95, half: 0 },
};
const WORLD_OBSTACLES: ObstacleKind[][] = [['wall', 'stump'], ['cactus', 'bones'], ['pine', 'icerock'], ['lavarock']];

/** Distance from point to a capsule's core segment. */
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax, vz = bz - az;
  const l2 = vx * vx + vz * vz;
  let t = l2 > 0 ? ((px - ax) * vx + (pz - az) * vz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}
export const obstacleDist = (o: Obstacle, x: number, z: number) => segDist(x, z, o.ax, o.az, o.bx, o.bz) - o.r;

export function makeObstacle(kind: ObstacleKind, x: number, z: number, rot: number, scale = 1): Obstacle {
  const s = OBSTACLE_SHAPES[kind];
  const h = s.half * scale;
  const dx = Math.cos(rot) * h, dz = -Math.sin(rot) * h;
  return { kind, x, z, rot, scale, ax: x - dx, az: z - dz, bx: x + dx, bz: z + dz, r: s.r * scale };
}

/** Deterministic obstacle layout for a level: away from the start, the rim and each other. */
export function layoutObstacles(def: LevelDef, R = ARENA_RADIUS): Obstacle[] {
  const rng = mulberry32(def.seed);
  const kinds = WORLD_OBSTACLES[def.world];
  const out: Obstacle[] = [];
  for (let tries = 0; out.length < def.obstacles && tries < 2000; tries++) {
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const a = rng() * Math.PI * 2;
    const rad = 6 + rng() * (R - 9.5);
    const x = Math.sin(a) * rad, z = Math.cos(a) * rad;
    // keep the lane ahead of the start (heading +z) free
    if (z > -7 && Math.abs(x) < 3.5 && z < 13) continue;
    if (Math.hypot(x, z + 4) < 6) continue;
    const scale = kind === 'lavarock' || kind === 'icerock' ? 0.8 + rng() * 0.5 : 0.9 + rng() * 0.2;
    const o = makeObstacle(kind, x, z, rng() * Math.PI, scale);
    if (Math.hypot(o.ax, o.az) > R - 3.2 || Math.hypot(o.bx, o.bz) > R - 3.2) continue;
    if (out.some((p) => segDist(p.x, p.z, o.ax, o.az, o.bx, o.bz) < p.r + o.r + 3.6)) continue;
    out.push(o);
  }
  return out;
}

export class Game {
  def: LevelDef;
  readonly R = ARENA_RADIUS;
  readonly snake: Snake;
  readonly obstacles: Obstacle[];
  foods: Food[] = [];
  enemies: Enemy[] = [];
  hunger = 1;
  /** hunger ring just before the winning bite (decides the stars) */
  hungerAtWin = 1;
  score = 0;
  time = 0;
  status: 'play' | 'won' | 'dead' = 'play';
  death: DeathReason | null = null;
  private rng: Rng;
  private nextId = 1;
  private enemyTimer: number[] = [];
  readonly events: GameEvent[] = [];
  /** set by the view: hunger never drains (debug / demo) */
  noHunger = false;
  invincible = false;

  constructor(n: number, seed = Date.now()) {
    this.def = level(n);
    this.rng = mulberry32(seed);
    this.snake = new Snake(0, -4, 0, START_LENGTH);
    this.obstacles = layoutObstacles(this.def, this.R);
    const nf = this.def.n >= 15 ? 3 : 2;
    for (let i = 0; i < nf; i++) this.spawnFood();
    for (let i = 0; i < this.def.enemies; i++) this.enemyTimer.push(4 + i * 9);
  }

  get world() { return WORLDS[this.def.world]; }
  get progress() { return Math.min(1, (this.snake.length - START_LENGTH) / (this.def.target - START_LENGTH)); }
  get speed() { return this.def.speed * (1 + 0.12 * this.progress); }

  /** Is (x,z) free for an item of radius r? */
  free(x: number, z: number, r: number): boolean {
    if (Math.hypot(x, z) > this.R - 1.6 - r) return false;
    for (const o of this.obstacles) if (obstacleDist(o, x, z) < r + 1.1) return false;
    return true;
  }

  spawnFood(): Food {
    const roll = this.rng();
    const kind: FoodKind = roll < 0.62 ? 'apple' : roll < 0.88 ? 'watermelon' : 'berries';
    const s = this.snake;
    let best = { x: 0, z: 6 };
    let ok = false;
    for (let i = 0; i < 400; i++) {
      const a = this.rng() * Math.PI * 2;
      const rad = Math.sqrt(this.rng()) * (this.R - 2.4);
      const x = Math.sin(a) * rad, z = Math.cos(a) * rad;
      if (!this.free(x, z, FOOD_R)) continue;
      if (!ok || i < 200) best = { x, z }; // fallback: at least a free spot
      ok = true;
      if (Math.hypot(x - s.x, z - s.z) < 6) continue;
      if (this.foods.some((f) => Math.hypot(f.x - x, f.z - z) < 3)) continue;
      if (s.nearest(x, z) < 1.6) continue;
      best = { x, z };
      break;
    }
    const f: Food = { id: this.nextId++, kind, x: best.x, z: best.z, age: 0 };
    this.foods.push(f);
    this.events.push({ type: 'food', food: f });
    return f;
  }

  spawnEnemy(): Enemy {
    const s = this.snake;
    let best = { x: 0, z: this.R - 3, d: -1 };
    for (let i = 0; i < 24; i++) {
      const a = this.rng() * Math.PI * 2;
      const rad = this.R - 2.5 - this.rng() * 2;
      const x = Math.sin(a) * rad, z = Math.cos(a) * rad;
      if (!this.free(x, z, ENEMY_R)) continue;
      const d = Math.hypot(x - s.x, z - s.z);
      if (d > best.d) best = { x, z, d };
    }
    const e: Enemy = {
      id: this.nextId++, kind: this.world.enemy, x: best.x, z: best.z,
      heading: Math.atan2(s.x - best.x, s.z - best.z), fleeT: 0, age: 0, moving: 0,
    };
    this.enemies.push(e);
    this.events.push({ type: 'spawn', enemy: e });
    return e;
  }

  private die(reason: DeathReason): void {
    if (this.invincible && reason !== 'hunger') return;
    this.status = 'dead';
    this.death = reason;
    this.events.push({ type: 'die', reason });
  }

  /** Advance the simulation. turn: +1 = left, -1 = right. */
  step(dt: number, turn: number): void {
    if (this.status !== 'play') return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const s = this.snake;
    s.update(dt, this.speed, Math.max(-1, Math.min(1, turn)), this.def.turnRate);
    if (!this.noHunger) this.hunger -= dt / this.def.hungerTime;
    if (this.hunger <= 0) { this.hunger = 0; this.die('hunger'); return; }
    if (Math.hypot(s.x, s.z) > this.R - HEAD_R) { this.die('wall'); return; }
    for (const o of this.obstacles) if (obstacleDist(o, s.x, s.z) < HEAD_R * 0.8) { this.die('obstacle'); return; }
    if (s.hitsSelf()) { this.die('self'); return; }

    for (let i = this.foods.length - 1; i >= 0; i--) {
      const f = this.foods[i];
      f.age += dt;
      if (Math.hypot(f.x - s.x, f.z - s.z) < HEAD_R + FOOD_R + 0.15) {
        this.foods.splice(i, 1);
        const info = FOODS[f.kind];
        this.score += info.points;
        s.length += info.grow;
        this.hungerAtWin = this.hunger;
        this.hunger = 1;
        for (const e of this.enemies) e.fleeT = 3;
        this.events.push({ type: 'eat', kind: f.kind, x: f.x, z: f.z, points: info.points });
        if (s.length >= this.def.target) {
          s.length = Math.max(s.length, this.def.target);
          this.status = 'won';
          this.events.push({ type: 'win' });
          return;
        }
        this.spawnFood();
      }
    }

    for (let i = 0; i < this.enemyTimer.length; i++) {
      if (this.enemyTimer[i] > 0) {
        this.enemyTimer[i] -= dt;
        if (this.enemyTimer[i] <= 0) this.spawnEnemy();
      }
    }
    for (const e of this.enemies) {
      this.moveEnemy(e, dt);
      if (e.age > 1.2) {
        if (Math.hypot(e.x - s.x, e.z - s.z) < ENEMY_R + HEAD_R) { this.die('enemy'); return; }
      }
    }
  }

  private moveEnemy(e: Enemy, dt: number): void {
    const s = this.snake;
    e.age += dt;
    if (e.fleeT > 0) e.fleeT = Math.max(0, e.fleeT - dt);
    if (e.age < 1.2) { e.moving = 0; return; } // emerging
    let dx = s.x - e.x, dz = s.z - e.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    if (e.fleeT > 0) { dx = -dx; dz = -dz; }
    // steer around obstacles (the bat flies over them) and away from the rim
    if (e.kind !== 'bat') {
      for (const o of this.obstacles) {
        const od = obstacleDist(o, e.x, e.z);
        if (od < 2.2) {
          const ox = e.x - o.x, oz = e.z - o.z;
          const ol = Math.hypot(ox, oz) || 1;
          const w = (2.2 - od) * 1.6;
          dx += (ox / ol) * w; dz += (oz / ol) * w;
        }
      }
    }
    const rr = Math.hypot(e.x, e.z);
    if (rr > this.R - 3) { const w = (rr - (this.R - 3)) * 1.5; dx -= (e.x / rr) * w; dz -= (e.z / rr) * w; }
    const want = Math.atan2(dx, dz);
    let diff = want - e.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const tr = 2.4 * dt;
    e.heading += Math.max(-tr, Math.min(tr, diff));
    const sp = this.def.enemySpeed * (e.fleeT > 0 ? 1.25 : 1);
    e.x += Math.sin(e.heading) * sp * dt;
    e.z += Math.cos(e.heading) * sp * dt;
    // hard limits: inside the arena, outside obstacles
    const r2 = Math.hypot(e.x, e.z);
    if (r2 > this.R - 1.2) { e.x *= (this.R - 1.2) / r2; e.z *= (this.R - 1.2) / r2; }
    if (e.kind !== 'bat') {
      for (const o of this.obstacles) {
        const od = obstacleDist(o, e.x, e.z);
        if (od < ENEMY_R) {
          const ox = e.x - o.x, oz = e.z - o.z; const ol = Math.hypot(ox, oz) || 1;
          e.x += (ox / ol) * (ENEMY_R - od); e.z += (oz / ol) * (ENEMY_R - od);
        }
      }
    }
    e.moving = sp;
  }
}
