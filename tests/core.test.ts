import { describe, expect, it } from 'vitest';
import { coinsFor, level, starsFor, TOTAL_LEVELS, ARENA_RADIUS } from '../src/core/levels';
import { Snake, SPACING } from '../src/core/snake';
import { Game, layoutObstacles, obstacleDist, segDist } from '../src/core/game';
import { buySkin, completeLevel, defaultProgress, isUnlocked, nextLevel, parseProgress } from '../src/core/progress';

describe('levels', () => {
  it('target length goes from 10 to 45 and speed rises', () => {
    expect(level(1).target).toBe(10);
    expect(level(40).target).toBe(45);
    for (let n = 2; n <= TOTAL_LEVELS; n++) {
      expect(level(n).target).toBeGreaterThanOrEqual(level(n - 1).target);
      expect(level(n).speed).toBeGreaterThan(level(n - 1).speed);
      expect(level(n).enemySpeed).toBeGreaterThan(level(n - 1).enemySpeed);
    }
    expect(level(11).world).toBe(1);
    expect(level(11).idx).toBe(1);
    expect(() => level(41)).toThrow();
  });
  it('stars and coins', () => {
    expect(starsFor(0.1)).toBe(1);
    expect(starsFor(0.41)).toBe(2);
    expect(starsFor(0.4)).toBe(1);
    expect(starsFor(0.71)).toBe(3);
    expect(coinsFor(3, 1)).toBe(130);
    expect(coinsFor(1, 2)).toBe(120);
  });
});

describe('snake', () => {
  it('moves forward and trails segments at even spacing', () => {
    const s = new Snake(0, 0, 0, 5);
    for (let i = 0; i < 60; i++) s.update(1 / 60, 6, 0, 3);
    expect(s.z).toBeCloseTo(6, 3);
    const out = new Float32Array(20);
    s.segments(out, 5);
    for (let i = 0; i < 5; i++) expect(out[i * 2 + 1]).toBeCloseTo(6 - (i + 1) * SPACING, 2);
  });
  it('turning left rotates heading positive; tight circle hits itself when long', () => {
    const s = new Snake(0, 0, 0, 30);
    let hit = false;
    for (let i = 0; i < 600 && !hit; i++) { s.update(1 / 60, 5, 1, 3); hit = s.hitsSelf(); }
    expect(s.heading).toBeGreaterThan(0);
    expect(hit).toBe(true);
    const short = new Snake(0, 0, 0, 4);
    let h2 = false;
    for (let i = 0; i < 600; i++) { short.update(1 / 60, 5, 1, 3); h2 = h2 || short.hitsSelf(); }
    expect(h2).toBe(false);
  });
});

describe('game', () => {
  it('obstacles stay inside, apart, and clear of the start lane', () => {
    for (let n = 1; n <= TOTAL_LEVELS; n++) {
      const obs = layoutObstacles(level(n));
      expect(obs.length).toBeGreaterThan(2);
      for (const o of obs) {
        expect(Math.hypot(o.ax, o.az)).toBeLessThan(ARENA_RADIUS - 3);
        expect(obstacleDist(o, 0, -4)).toBeGreaterThan(2);
        expect(obstacleDist(o, 0, 4)).toBeGreaterThan(1);
      }
    }
  });
  it('food never spawns inside obstacles or outside the arena', () => {
    for (let n = 1; n <= TOTAL_LEVELS; n += 3) {
      const g = new Game(n, n * 13);
      for (let i = 0; i < 60; i++) g.spawnFood();
      for (const f of g.foods) {
        expect(Math.hypot(f.x, f.z)).toBeLessThan(ARENA_RADIUS - 1.5);
        for (const o of g.obstacles) expect(obstacleDist(o, f.x, f.z)).toBeGreaterThan(1);
      }
    }
  });
  it('enemies spawn far from the head', () => {
    for (let n = 1; n <= TOTAL_LEVELS; n += 4) {
      const g = new Game(n, n);
      const e = g.spawnEnemy();
      expect(Math.hypot(e.x - g.snake.x, e.z - g.snake.z)).toBeGreaterThan(ARENA_RADIUS * 0.6);
    }
  });
  it('eating grows, scores, refills hunger and scares enemies', () => {
    const g = new Game(1, 1);
    g.hunger = 0.3;
    const e = g.spawnEnemy();
    g.foods = [{ id: 99, kind: 'watermelon', x: g.snake.x, z: g.snake.z + 0.6, age: 0 }];
    g.step(1 / 60, 0);
    expect(g.score).toBe(30);
    expect(g.snake.length).toBe(6);
    expect(g.hunger).toBe(1);
    expect(e.fleeT).toBeGreaterThan(2.9);
    expect(g.foods.length).toBe(1);
  });
  it('hitting the wall or starving loses; reaching the target wins', () => {
    const g = new Game(1, 2);
    g.obstacles.length = 0;
    let t = 0;
    while (g.status === 'play' && t < 20) { g.step(1 / 60, 0); t += 1 / 60; }
    expect(g.death).toBe('wall');
    const h = new Game(1, 3);
    h.hunger = 0.001;
    h.step(1 / 30, 0);
    expect(h.death).toBe('hunger');
    const w = new Game(1, 4);
    w.snake.length = 9;
    w.foods = [{ id: 1, kind: 'apple', x: w.snake.x, z: w.snake.z + 0.5, age: 0 }];
    w.step(1 / 60, 0);
    expect(w.status).toBe('won');
  });
  it('an enemy reaching the head kills', () => {
    const g = new Game(1, 5);
    const e = g.spawnEnemy();
    e.age = 5; e.x = g.snake.x; e.z = g.snake.z + 0.5;
    g.step(1 / 60, 0);
    expect(g.death).toBe('enemy');
  });
  it('segDist', () => {
    expect(segDist(0, 1, -1, 0, 1, 0)).toBeCloseTo(1);
    expect(segDist(3, 0, -1, 0, 1, 0)).toBeCloseTo(2);
  });
});

describe('progress', () => {
  it('unlocks in order, pays coins, buys skins, survives junk', () => {
    const p = defaultProgress();
    expect(isUnlocked(p, 1)).toBe(true);
    expect(isUnlocked(p, 2)).toBe(false);
    const r = completeLevel(p, 1, 3, 200);
    expect(r.coins).toBe(130);
    expect(isUnlocked(p, 2)).toBe(true);
    expect(nextLevel(p)).toBe(2);
    expect(buySkin(p, 'gold')).toBe(false);
    p.coins = 1200;
    expect(buySkin(p, 'gold')).toBe(true);
    expect(p.coins).toBe(200);
    expect(p.skin).toBe('gold');
    const back = parseProgress(JSON.stringify(p));
    expect(back).toEqual(p);
    expect(parseProgress('{bad').coins).toBe(0);
    expect(parseProgress('{"owned":["hack"],"skin":"hack","coins":-5}').skin).toBe('classic');
  });
});

import { autopilot } from '../src/core/autopilot';
describe('autopilot', () => {
  it('finishes early levels of each world most of the time', () => {
    let wins = 0, runs = 0;
    for (const n of [1, 2, 11, 21, 31]) for (const seed of [1, 2, 3]) {
      const g = new Game(n, seed);
      runs++;
      for (let i = 0; i < 60 * 240 && g.status === 'play'; i++) g.step(1 / 60, autopilot(g));
      if (g.status === 'won') wins++;
    }
    expect(wins / runs).toBeGreaterThan(0.5);
  });
});
