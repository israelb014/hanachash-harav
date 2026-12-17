// Renders app icons, Android launcher / TV banner / splash and the OG image from the game art (Chrome + sharp).
import { launch } from './browser.mjs';
import sharp from 'sharp';
import { readFileSync, mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
const b64 = (p) => readFileSync(resolve(root, p)).toString('base64');
const head = `data:image/png;base64,${b64('public/assets/snake_head_front.png')}`;
const full = `data:image/png;base64,${b64('public/assets/snake_full.png')}`;
const apple = `data:image/png;base64,${b64('public/assets/food_apple.png')}`;
const font = b64('node_modules/@fontsource/heebo/files/heebo-hebrew-900-normal.woff2');
const css = `@font-face{font-family:H;font-weight:900;src:url(data:font/woff2;base64,${font}) format('woff2')}html,body{margin:0;background:transparent}
.t{font-family:H;font-weight:900;line-height:1;background:linear-gradient(#e2ff8a,#8fdb3a 45%,#3e9e24);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 .05em 0 #1e4a12) drop-shadow(0 0 .02em #1e4a12)}`;
const BG = 'radial-gradient(circle at 50% 38%, #3f8f3a, #173f24 62%, #0b1922)';

const br = await launch({ headed: false });
const page = await br.newPage();
async function shot(w, h, html, out, transparent = false) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<style>${css}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(50);
  mkdirSync(dirname(out), { recursive: true });
  await page.screenshot({ path: out, omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } });
}
const iconHtml = (s, pad, bg = BG, round = 0.22) => `<div style="width:${s}px;height:${s}px;display:grid;place-items:center;background:${bg ?? 'transparent'};border-radius:${bg ? s * round : 0}px;overflow:hidden">
  <img src="${head}" style="width:${s * (1 - pad * 2)}px;filter:drop-shadow(0 ${s * 0.02}px ${s * 0.03}px rgba(0,0,0,.5))"></div>`;

await shot(1024, 1024, iconHtml(1024, 0.12), resolve(root, 'build/icon.png'), true);
const ic = sharp(resolve(root, 'build/icon.png'));
mkdirSync(resolve(root, 'build/icons'), { recursive: true });
mkdirSync(resolve(root, 'public/icons'), { recursive: true });
for (const s of [512, 256, 128, 64]) await ic.clone().resize(s).png().toFile(resolve(root, `build/icons/${s}x${s}.png`));
for (const s of [192, 512]) await ic.clone().resize(s).png().toFile(resolve(root, `public/icons/icon-${s}.png`));
await shot(512, 512, iconHtml(512, 0.22, BG, 0), resolve(root, 'public/icons/maskable-512.png'));
// OG / cover image
await shot(1200, 630, `<div style="width:1200px;height:630px;background:radial-gradient(ellipse 70% 70% at 50% 60%, #2d6a2e, #0b1922 75%);display:grid;place-items:center;position:relative">
  <img src="${full}" style="position:absolute;width:640px;left:280px;bottom:40px;opacity:.95">
  <div class="t" style="font-size:150px;position:relative;margin-top:-160px">הנחש הרעב</div>
  <img src="${apple}" style="position:absolute;width:110px;left:120px;top:120px"></div>`, resolve(root, 'public/og.png'));

const res = resolve(root, 'android/app/src/main/res');
if (existsSync(res)) {
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    const dir = `${res}/mipmap-${d}`;
    mkdirSync(dir, { recursive: true });
    const s = Math.round(48 * k);
    await shot(s, s, iconHtml(s, 0.1, BG, 0.2), `${dir}/ic_launcher.png`, true);
    await shot(s, s, iconHtml(s, 0.14, BG, 0.5), `${dir}/ic_launcher_round.png`, true);
    const f = Math.round(108 * k);
    await shot(f, f, iconHtml(f, 0.25, null), `${dir}/ic_launcher_foreground.png`, true);
    for (const o of ['land', 'port']) {
      const w = Math.round((o === 'land' ? 480 : 320) * k), h = Math.round((o === 'land' ? 320 : 480) * k);
      const m = Math.min(w, h);
      mkdirSync(`${res}/drawable-${o}-${d}`, { recursive: true });
      await shot(w, h, `<div style="width:${w}px;height:${h}px;background:#0b1922;display:grid;place-items:center"><div style="text-align:center"><img src="${head}" style="width:${m * 0.42}px"><div class="t" style="font-size:${m * 0.16}px;margin-top:${m * 0.04}px">הנחש הרעב</div></div></div>`, `${res}/drawable-${o}-${d}/splash.png`);
    }
  }
  await shot(480, 320, `<div style="width:480px;height:320px;background:#0b1922;display:grid;place-items:center"><div style="text-align:center"><img src="${head}" style="width:130px"><div class="t" style="font-size:52px;margin-top:12px">הנחש הרעב</div></div></div>`, `${res}/drawable/splash.png`);
  // Android TV banner 320x180
  mkdirSync(`${res}/drawable-xhdpi`, { recursive: true });
  await shot(320, 180, `<div style="width:320px;height:180px;background:${BG};display:flex;align-items:center;justify-content:center;gap:10px;direction:rtl">
    <div class="t" style="font-size:50px;text-align:center">הנחש<br>הרעב</div><img src="${head}" style="width:120px"></div>`, `${res}/drawable-xhdpi/banner.png`);
  writeFileSync(`${res}/values/ic_launcher_background.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#173F24</color>\n</resources>\n');
}
await br.close();
console.log('icons done');
