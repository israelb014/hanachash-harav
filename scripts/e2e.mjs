// End-to-end test on the production web build (vite preview + real Chrome; headed when DISPLAY is set).
// Plays a level to completion, loses one, pauses, navigates menus by keyboard, buys a skin, checks the download page.
// Usage: npm run build && node scripts/e2e.mjs
import { preview } from 'vite';
import { mkdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { launch } from './browser.mjs';

const SHOTS = 'shots/e2e';
mkdirSync(SHOTS, { recursive: true });
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const server = await preview({ preview: { port: 4355, strictPort: true }, logLevel: 'warn' });
const BASE = 'http://localhost:4355/hanachash-harav/';
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 1344, height: 756 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|icon-|net::ERR/.test(m.text())) errors.push(m.text()); });
let failed = 0;
const step = async (name, fn) => {
  const t = Date.now();
  try { await fn(); console.log(`PASS ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); await page.screenshot({ path: `${SHOTS}/fail-${name.replace(/\W+/g, '_')}.png` }).catch(() => {}); }
};
const st = () => page.evaluate(() => window.__hh.state());
const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png` });
const ready = async () => { await page.waitForFunction(() => window.__hh && !document.getElementById('loading'), null, { timeout: 30000 }); await page.waitForTimeout(600); };
/** The 3D canvas really draws: the screenshot of the game area has real color variety. */
async function canvasDrawn(name) {
  const buf = await page.screenshot({ path: `${SHOTS}/${name}.png` });
  const { channels } = await sharp(buf).extract({ left: 200, top: 300, width: 900, height: 400 }).stats();
  const sd = channels.slice(0, 3).reduce((a, c) => a + c.stdev, 0) / 3;
  if (sd < 12) throw new Error(`canvas looks blank (stdev ${sd.toFixed(1)})`);
  return sd;
}

await step('title loads (RTL, Hebrew, 3D demo)', async () => {
  await page.goto(BASE);
  await ready();
  if (await page.evaluate(() => document.documentElement.dir) !== 'rtl') throw new Error('not rtl');
  await page.getByRole('button', { name: /שחק/ }).waitFor();
  await canvasDrawn('01_title');
});

await step('settings: version shown, changes persist', async () => {
  await page.click('#title [data-act=settings]');
  await page.locator('#settings.on').waitFor();
  const ver = await page.locator('#settings .ver').textContent();
  if (!ver.includes(pkg.version)) throw new Error('version text: ' + ver);
  await page.click('[data-switch=music]');
  await page.click('[data-control=pad]');
  await shot('11_settings');
  await page.click('[data-act=save]');
  await page.reload(); await ready();
  await page.click('#title [data-act=settings]');
  if (await page.getAttribute('[data-switch=music]', 'aria-checked') !== 'false') throw new Error('music not saved');
  if (!(await page.getAttribute('[data-control=pad]', 'class')).includes('on')) throw new Error('control not saved');
  await page.click('[data-switch=music]');
  await page.click('[data-control=keyboard]');
  await page.click('[data-act=save]');
});

await step('keyboard menu navigation + level lock', async () => {
  await page.keyboard.press('ArrowDown');
  const f1 = await page.evaluate(() => document.activeElement?.textContent?.trim());
  await page.keyboard.press('ArrowLeft');
  const f2 = await page.evaluate(() => document.activeElement?.textContent?.trim());
  if (!f1 || f1 === f2) throw new Error(`focus did not move: ${f1} -> ${f2}`);
  await page.keyboard.press('Escape');
  await page.click('#title [data-act=levels]');
  await page.locator('#levels.on').waitFor();
  if (!(await page.getAttribute('[data-level="2"]', 'data-locked'))) throw new Error('level 2 should be locked');
  await shot('02_levels');
  await page.keyboard.press('Escape');
  if ((await st()).screen !== 'title') throw new Error('Escape did not go back');
});

await step('play level 1 to completion (autopilot)', async () => {
  await page.click('#title [data-act=levels]');
  await page.click('[data-level="1"]');
  await page.waitForTimeout(900);
  await shot('03a_intro');
  await page.evaluate(() => { window.__hh.autopilot(true); window.__hh.invincible(true); });
  await page.waitForFunction(() => window.__hh.state().phase === 'play', null, { timeout: 20000 });
  await page.waitForTimeout(2500);
  await canvasDrawn('03_gameplay');
  const s1 = await st();
  await page.evaluate(() => window.__hh.fast(6));
  await page.waitForFunction(() => document.querySelector('#complete.on'), null, { timeout: 120000 });
  await page.evaluate(() => window.__hh.fast(1));
  await page.waitForTimeout(1600);
  await shot('08_complete');
  const s = await st();
  if (s.stars[0] < 1 || s.coins < 110) throw new Error('no reward ' + JSON.stringify(s));
  if (!(s.length >= 10 && s.score > s1.score)) throw new Error('did not grow ' + JSON.stringify(s));
});

await step('next level unlocked, pause + resume, lose by hitting the wall', async () => {
  await page.evaluate(() => window.__hh.autopilot(false));
  await page.click('#complete [data-act=next]');
  await page.waitForTimeout(400);
  if ((await st()).level !== 2) throw new Error('not level 2');
  await page.keyboard.press('Escape');
  await page.locator('#pause.on').waitFor();
  await shot('07_pause');
  await page.keyboard.press('Enter'); // focused: continue
  await page.waitForTimeout(300);
  if ((await st()).phase === 'paused') throw new Error('did not resume');
  await page.evaluate(() => window.__hh.fast(6));
  await page.waitForFunction(() => document.querySelector('#gameover.on'), null, { timeout: 60000 });
  await page.evaluate(() => window.__hh.fast(1));
  await page.waitForTimeout(500);
  await shot('09_gameover');
  const s = await st();
  if (s.phase !== 'lost') throw new Error('phase ' + s.phase);
});

await step('steering turns the snake (keyboard)', async () => {
  await page.click('#gameover [data-act=restart]');
  await page.waitForFunction(() => window.__hh.state().phase === 'play', null, { timeout: 20000 });
  const h0 = await page.evaluate(() => window.__hh.app.game.snake.heading);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowLeft');
  const h1 = await page.evaluate(() => window.__hh.app.game.snake.heading);
  if (!(h1 > h0 + 0.2)) throw new Error(`left turn: ${h0} -> ${h1}`);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyD');
  const h2 = await page.evaluate(() => window.__hh.app.game.snake.heading);
  if (!(h2 < h1 - 0.2)) throw new Error(`right turn: ${h1} -> ${h2}`);
  await page.keyboard.press('Escape');
  await page.click('#pause [data-act=menu]');
});

await step('skins shop: too poor, then buy gold', async () => {
  await page.click('#title [data-act=shop]');
  await page.locator('#shop.on').waitFor();
  await page.waitForTimeout(800);
  await page.click('[data-buy=gold]');
  if (await page.locator('.modal').count()) throw new Error('should not offer purchase');
  await page.evaluate(() => { window.__hh.app.p.coins = 1200; window.__hh.app.save(); });
  await page.click('#shop [data-act=back]');
  await page.click('#title [data-act=shop]');
  await page.click('[data-buy=gold]');
  await page.click('[data-modal=yes]');
  await page.waitForTimeout(600);
  await shot('10_shop');
  const p = await page.evaluate(() => window.__hh.app.p);
  if (p.skin !== 'gold' || p.coins !== 200) throw new Error('buy failed ' + p.skin + ' ' + p.coins);
});

await step('touch controls appear with touch control type', async () => {
  await page.evaluate(() => { window.__hh.app.p.settings.control = 'touch'; window.__hh.start(1); });
  await page.waitForTimeout(500);
  if (await page.locator('[data-touch]').count() !== 2) throw new Error('no touch buttons');
  await page.waitForTimeout(3000);
  await canvasDrawn('03b_gameplay_touch_gold');
});

await step('download page resolves buttons', async () => {
  const d = await ctx.newPage();
  await d.goto(BASE + 'download.html');
  await d.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 20000 });
  const hrefs = await d.$$eval('a[data-asset]', (as) => as.map((a) => a.href));
  if (hrefs.length !== 3 || hrefs.some((h) => !h.startsWith('https://github.com/israelb014/hanachash-harav/releases/'))) throw new Error('bad links ' + hrefs);
  const play = await d.getAttribute('#play', 'href');
  if (play !== './') throw new Error('play link ' + play);
  await d.screenshot({ path: `${SHOTS}/download.png` });
  await d.close();
});

if (errors.length) { failed++; console.log('PAGE ERRORS:\n  ' + errors.slice(0, 10).join('\n  ')); }
await b.close();
server.httpServer.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
