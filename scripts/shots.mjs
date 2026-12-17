// Screenshot tour of every screen (production build via vite preview). Usage: node scripts/shots.mjs [outDir] [width] [height]
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { launch } from './browser.mjs';

const OUT = process.argv[2] || 'shots/tour';
const W = +(process.argv[3] || 1344), H = +(process.argv[4] || 756);
mkdirSync(OUT, { recursive: true });
const server = await preview({ preview: { port: 4353, strictPort: true }, logLevel: 'warn' });
const b = await launch();
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.type(), m.text()); });
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const wait = (ms) => page.waitForTimeout(ms);
const st = () => page.evaluate(() => window.__hh.state());
await page.goto('http://localhost:4353/hanachash-harav/');
await page.waitForFunction(() => window.__hh && !document.getElementById('loading'), null, { timeout: 20000 });
await wait(1500); await shot('01_title');
await page.click('[data-act=levels]'); await wait(700); await shot('02_levels');
await page.click('[data-act=back]'); await wait(300);
await page.click('#title [data-act=shop]'); await wait(1200); await shot('10_shop');
await page.click('#shop [data-act=back]'); await wait(300);
await page.click('#title [data-act=settings]'); await wait(800); await shot('11_settings');
await page.click('#settings [data-act=back]'); await wait(300);
for (const [n, name] of [[1, '03_forest'], [11, '04_desert'], [21, '05_snow'], [31, '06_lava']]) {
  await page.evaluate((n) => window.__hh.start(n), n);
  await wait(900);
  if (n === 1) await shot('03a_intro');
  await page.evaluate(() => { window.__hh.autopilot(true); window.__hh.invincible(true); });
  await wait(10000);
  await shot(name);
}
await page.keyboard.press('Escape'); await wait(500); await shot('07_pause');
await page.click('#pause [data-act=resume]'); await wait(300);
// complete a level
await page.evaluate(() => window.__hh.start(1)); await wait(300);
await page.evaluate(() => { window.__hh.autopilot(true); window.__hh.invincible(true); window.__hh.fast(8); });
await page.waitForFunction(() => document.querySelector('#complete.on'), null, { timeout: 90000 });
await page.evaluate(() => window.__hh.fast(1));
await wait(1800); await shot('08_complete');
// lose: drive straight with no autopilot -> wall
await page.evaluate(() => { window.__hh.start(2); window.__hh.autopilot(false); window.__hh.fast(6); });
await page.waitForFunction(() => document.querySelector('#gameover.on'), null, { timeout: 30000 });
await page.evaluate(() => window.__hh.fast(1));
await wait(700); await shot('09_gameover');
console.log(JSON.stringify(await st()));
await b.close();
server.httpServer.close();
