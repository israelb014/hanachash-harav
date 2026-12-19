// Plays one early and one late level of every world with the autopilot (production web build, real Chrome),
// fails on any console error, then reports fps per quality level on the last level.
// Usage: npm run build && node scripts/playall.mjs
import { preview } from 'vite';
import { launch } from './browser.mjs';

const LEVELS = [1, 10, 11, 20, 21, 30, 31, 40];
const server = await preview({ preview: { port: 4356, strictPort: true }, logLevel: 'warn' });
const BASE = 'http://localhost:4356/hanachash-harav/';
const b = await launch();
let failed = 0;
const errors = [];
async function open(q) {
  const ctx = await b.newContext({ viewport: { width: 1344, height: 756 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|icon-|net::ERR/.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE + (q ? `?quality=${q}` : ''));
  await page.waitForFunction(() => window.__hh && !document.getElementById('loading'), null, { timeout: 30000 });
  return page;
}
const page = await open();
for (const n of LEVELS) {
  const t = Date.now();
  try {
    await page.evaluate((n) => { window.__hh.fast(1); window.__hh.start(n); }, n);
    await page.waitForFunction(() => window.__hh.state().phase === 'play', null, { timeout: 20000 });
    await page.evaluate(() => { window.__hh.autopilot(true); window.__hh.invincible(true); window.__hh.fast(6); });
    await page.waitForFunction(() => document.querySelector('#complete.on'), null, { timeout: 240000 });
    const s = await page.evaluate(() => window.__hh.state());
    console.log(`PASS level ${n}: score ${s.score}, length ${s.length}, quality ${s.quality} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
  } catch (e) { failed++; console.log(`FAIL level ${n}: ${e.message.split('\n')[0]}`); }
}
for (const q of ['low', 'medium', 'high']) {
  const p = await open(q);
  await p.evaluate(() => window.__hh.start(40));
  await p.waitForFunction(() => window.__hh.state().phase === 'play', null, { timeout: 20000 });
  await p.evaluate(() => { window.__hh.autopilot(true); window.__hh.invincible(true); });
  await p.waitForTimeout(5000);
  const s = await p.evaluate(() => window.__hh.state());
  console.log(`fps ${q}: ${s.fps} (reported quality ${s.quality})`);
  await p.context().close();
}
if (errors.length) { failed++; console.log('CONSOLE ERRORS:\n' + errors.join('\n')); }
await b.close();
await server.close();
console.log(failed ? `FAILED ${failed}` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
