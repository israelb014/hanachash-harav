// Simple steering AI: heads for the nearest food, avoids the rim, obstacles, its own body and enemies.
// Used for the menu background demo and by the end-to-end test.
import { type Game, obstacleDist } from './game';
import { SPACING } from './snake';

export function autopilot(g: Game): number {
  const s = g.snake;
  let tx = 0, tz = 0, best = Infinity;
  for (const f of g.foods) {
    const d = Math.hypot(f.x - s.x, f.z - s.z);
    if (d < best) { best = d; tx = f.x; tz = f.z; }
  }
  const want = Math.atan2(tx - s.x, tz - s.z);
  const body = new Float32Array(200);
  const n = Math.min(100, s.segments(body, Math.min(100, Math.floor(s.shown))));
  const danger = (a: number): number => {
    let d = 0;
    for (const dist of [1.2, 2.4, 3.6, 4.8]) {
      const x = s.x + Math.sin(a) * dist, z = s.z + Math.cos(a) * dist;
      const w = 6 - dist;
      if (Math.hypot(x, z) > g.R - 1.4) d += 10 * w;
      for (const o of g.obstacles) if (obstacleDist(o, x, z) < 1.0) d += 10 * w;
      for (let i = 4; i < n; i++) if (Math.hypot(body[i * 2] - x, body[i * 2 + 1] - z) < SPACING * 1.3) { d += 8 * w; break; }
      for (const e of g.enemies) if (Math.hypot(e.x - x, e.z - z) < 2.2) d += 6 * w;
    }
    return d;
  };
  let bestA = s.heading, bestScore = Infinity;
  for (let k = -6; k <= 6; k++) {
    const a = s.heading + k * 0.22;
    let diff = want - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const score = Math.abs(diff) * 1.5 + danger(a) + Math.abs(k) * 0.05;
    if (score < bestScore) { bestScore = score; bestA = a; }
  }
  const d = bestA - s.heading;
  return Math.max(-1, Math.min(1, d * 3));
}
