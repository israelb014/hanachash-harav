// Saved progress: stars per level, coins, owned skins, settings, best scores.
import { coinsFor, TOTAL_LEVELS } from './levels';
import { SKINS, type SkinId } from './skins';

export type ControlType = 'keyboard' | 'touch' | 'pad';
export type QualitySetting = 'auto' | 'low' | 'medium' | 'high';
export interface Settings { music: boolean; sfx: boolean; vibe: boolean; control: ControlType; lang: 'he'; quality: QualitySetting }
export interface Progress {
  v: 1;
  coins: number;
  stars: number[]; // 0..3 per level
  best: number[]; // best score per level
  owned: SkinId[];
  skin: SkinId;
  settings: Settings;
}

export function defaultProgress(control: ControlType = 'keyboard'): Progress {
  return {
    v: 1, coins: 0,
    stars: new Array(TOTAL_LEVELS).fill(0), best: new Array(TOTAL_LEVELS).fill(0),
    owned: ['classic'], skin: 'classic',
    settings: { music: true, sfx: true, vibe: true, control, lang: 'he', quality: 'auto' },
  };
}

/** Parse saved JSON defensively; anything broken falls back to defaults. */
export function parseProgress(raw: string | null, control: ControlType = 'keyboard'): Progress {
  const d = defaultProgress(control);
  if (!raw) return d;
  try {
    const j = JSON.parse(raw) as Partial<Progress>;
    const nums = (a: unknown, max: number) => d.stars.map((_, i) => {
      const v = Array.isArray(a) ? Number(a[i]) : 0;
      return Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
    });
    const ids = SKINS.map((s) => s.id);
    const owned = Array.isArray(j.owned) ? j.owned.filter((x): x is SkinId => ids.includes(x as SkinId)) : [];
    if (!owned.includes('classic')) owned.unshift('classic');
    const skin = owned.includes(j.skin as SkinId) ? (j.skin as SkinId) : 'classic';
    const s = (j.settings ?? {}) as Partial<Settings>;
    return {
      v: 1,
      coins: Math.max(0, Math.floor(Number(j.coins) || 0)),
      stars: nums(j.stars, 3), best: nums(j.best, 1e9), owned, skin,
      settings: {
        music: s.music !== false, sfx: s.sfx !== false, vibe: s.vibe !== false,
        control: s.control === 'touch' || s.control === 'pad' || s.control === 'keyboard' ? s.control : control,
        lang: 'he',
        quality: s.quality === 'low' || s.quality === 'medium' || s.quality === 'high' ? s.quality : 'auto',
      },
    };
  } catch { return d; }
}

export const isUnlocked = (p: Progress, n: number) => n === 1 || (p.stars[n - 2] ?? 0) > 0;
export const totalStars = (p: Progress) => p.stars.reduce((a, b) => a + b, 0);
/** Highest unlocked level (where "play" continues). */
export function nextLevel(p: Progress): number {
  let n = 1;
  for (let i = 1; i <= TOTAL_LEVELS; i++) if (isUnlocked(p, i)) n = i;
  return n;
}

/** Record a finished level. Returns coins earned and whether the score is a new best. */
export function completeLevel(p: Progress, n: number, stars: number, score: number): { coins: number; newBest: boolean } {
  const coins = coinsFor(stars, n);
  p.coins += coins;
  p.stars[n - 1] = Math.max(p.stars[n - 1], stars);
  const newBest = score > p.best[n - 1];
  if (newBest) p.best[n - 1] = score;
  return { coins, newBest };
}

export function recordScore(p: Progress, n: number, score: number): boolean {
  if (score > p.best[n - 1]) { p.best[n - 1] = score; return true; }
  return false;
}

export function buySkin(p: Progress, id: SkinId): boolean {
  const s = SKINS.find((k) => k.id === id);
  if (!s || p.owned.includes(id) || p.coins < s.price) return false;
  p.coins -= s.price;
  p.owned.push(id);
  p.skin = id;
  return true;
}
