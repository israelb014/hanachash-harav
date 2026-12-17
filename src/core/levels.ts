// Level and world definitions: 4 worlds x 10 levels, difficulty rises gradually from level 1 to 40.
export type WorldId = 'forest' | 'desert' | 'snow' | 'lava';
export interface WorldDef { id: WorldId; name: string; enemy: 'eyes' | 'scorpion' | 'wolf' | 'bat' }
export const WORLDS: WorldDef[] = [
  { id: 'forest', name: 'יער', enemy: 'eyes' },
  { id: 'desert', name: 'מדבר', enemy: 'scorpion' },
  { id: 'snow', name: 'שלג', enemy: 'wolf' },
  { id: 'lava', name: 'לבה', enemy: 'bat' },
];
export const LEVELS_PER_WORLD = 10;
export const TOTAL_LEVELS = WORLDS.length * LEVELS_PER_WORLD;
export const ARENA_RADIUS = 19;
export const START_LENGTH = 4;

export interface LevelDef {
  n: number; // 1..40
  world: number; // 0..3
  idx: number; // 1..10 inside the world
  target: number; // length to reach
  speed: number; // snake speed (units/s) at the start of the level
  turnRate: number; // rad/s
  hungerTime: number; // seconds from a full ring to empty
  enemySpeed: number; // units/s
  enemies: number;
  obstacles: number;
  seed: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function level(n: number): LevelDef {
  if (!(n >= 1 && n <= TOTAL_LEVELS)) throw new Error('bad level ' + n);
  const t = (n - 1) / (TOTAL_LEVELS - 1);
  const world = Math.floor((n - 1) / LEVELS_PER_WORLD);
  const idx = ((n - 1) % LEVELS_PER_WORLD) + 1;
  const speed = lerp(5.0, 8.4, t);
  return {
    n, world, idx,
    target: Math.round(lerp(10, 45, t)),
    speed,
    turnRate: Math.min(4.2, Math.max(2.7, speed / 1.85)),
    hungerTime: lerp(24, 15, t),
    enemySpeed: lerp(2.0, 4.6, t),
    enemies: idx >= 8 && world >= 1 ? 2 : 1,
    obstacles: 4 + Math.floor(idx * 0.6) + world,
    seed: 1000 + n * 7919,
  };
}

export const levelLabel = (n: number) => { const d = level(n); return `${d.world + 1}-${d.idx}`; };

/** Stars by hunger ring left at completion: 1 always, 2 above 40%, 3 above 70%. */
export function starsFor(hungerLeft: number): 1 | 2 | 3 {
  if (hungerLeft > 0.7) return 3;
  if (hungerLeft > 0.4) return 2;
  return 1;
}

export const completionBonus = (n: number) => 100 + 10 * (n - 1);
/** Coins for finishing a level: 10 per star plus the completion bonus. */
export const coinsFor = (stars: number, n: number) => stars * 10 + completionBonus(n);

export const FOODS = {
  apple: { points: 10, grow: 1 },
  watermelon: { points: 30, grow: 2 },
  berries: { points: 50, grow: 3 },
} as const;
export type FoodKind = keyof typeof FOODS;
