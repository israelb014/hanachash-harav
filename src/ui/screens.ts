// HTML for every screen, after the mockups in design/mockups.
import { level, levelLabel, LEVELS_PER_WORLD } from '../core/levels';
import { isUnlocked, nextLevel, type Progress, totalStars } from '../core/progress';
import { SKINS } from '../core/skins';
import { A, I, img } from './icons';

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const coinPill = (p: Progress) => `<div class="pill coins">${img('icon_coin')}<span>מטבעות: <span class="ltr" data-coins>${fmt(p.coins)}</span></span></div>`;

export function titleHtml(p: Progress, soundOn: boolean): string {
  return `
  <div class="corner r">
    <button class="btn wood sq" data-nav data-act="trophy" aria-label="שלבים וכוכבים">${I.trophy}</button>
    <button class="btn wood sq" data-nav data-act="sound" aria-label="צליל">${soundOn ? I.sound : I.mute}</button>
  </div>
  <div class="corner l"><div class="starcount">${I.star(true)}<span class="ltr">${totalStars(p)}/120</span></div></div>
  <div class="logo">
    <img class="snake" src="${A('snake_full')}" alt="">
    <div class="board"></div>
    <span class="leaf" style="left:1.4rem;top:4rem;transform:rotate(-30deg)"></span>
    <span class="leaf" style="left:.4rem;top:12rem;transform:rotate(20deg)"></span>
    <span class="leaf" style="right:1.2rem;bottom:2rem;transform:rotate(140deg)"></span>
    <div class="t t1">הנחש</div><div class="t t2">הרעב</div>
    <img class="shead" src="${A('snake_head_front')}" alt="">
  </div>
  <button class="btn orange title-play" data-nav data-default data-act="play">שחק ${img('icon_play')}</button>
  <div class="title-row">
    <button class="btn wood" data-nav data-act="settings">${img('icon_settings')} הגדרות</button>
    <button class="btn wood" data-nav data-act="shop">${img('icon_skins')} חנות סקינים</button>
    <button class="btn wood" data-nav data-act="levels">${img('icon_map')} שלבים</button>
  </div>`;
}

// ---------- level select ----------
/** Two rows of five: 1-5 along the front edge, 6-10 back along the far side. */
const ROW: [number, number][] = [[15, 70], [31, 78], [47, 72], [63, 78], [79, 70], [82, 40], [66, 32], [50, 38], [34, 30], [18, 38]];
interface IslandDef { x: number; y: number; w: number; h: number; shape: string; top: string; side: string; sign: string; signPos: string; node: string; deco: string; path: [number, number][] }
const ISLANDS: IslandDef[] = [
  { x: 4.5, y: 10.5, w: 29, h: 19, shape: 'polygon(6% 34%, 18% 14%, 40% 6%, 64% 8%, 86% 16%, 98% 40%, 95% 68%, 78% 90%, 50% 97%, 22% 92%, 4% 70%)',
    top: 'radial-gradient(circle at 30% 40%, #a5e063 0 8%, transparent 9%), radial-gradient(ellipse at 50% 40%, #92d354, #5da336 75%)',
    side: 'linear-gradient(#6d4426, #3f2614)', sign: 'עולם 1: יער', signPos: 'right:30%;top:-1.6rem;background:linear-gradient(#a8743f,#7a4c26);border:.2rem solid #4a2c14', node: 'n-forest',
    deco: `${img('obstacle_tree_stump', 'deco" style="width:4.2rem;left:40%;top:44%')}${img('obstacle_brick_wall', 'deco" style="width:4rem;right:2%;top:6%')}${img('food_apple', 'deco" style="width:2rem;left:22%;top:50%')}${img('enemy_glowing_eyes', 'deco" style="width:4rem;left:-6%;top:-4%;opacity:.8')}`,
    path: ROW },
  { x: 40, y: 9.5, w: 28, h: 19.5, shape: 'polygon(4% 30%, 20% 12%, 44% 4%, 70% 8%, 92% 20%, 98% 48%, 90% 76%, 66% 94%, 38% 96%, 14% 86%, 2% 60%)',
    top: 'radial-gradient(ellipse at 40% 40%, #ffffff, #dbe7f2 70%, #c4d6e6)', side: 'linear-gradient(#9cc0dc, #5a7e9e)', sign: 'עולם 3: שלג', signPos: 'right:32%;top:-1.8rem;background:linear-gradient(#8a9aac,#5d6f84);border:.2rem solid #3c4a5c', node: 'n-snow',
    deco: `${img('obstacle_snowy_pine', 'deco" style="width:5rem;left:2%;top:-8%')}${img('obstacle_snowy_pine', 'deco" style="width:4.4rem;right:0%;top:-4%')}${img('enemy_wolf', 'deco" style="width:3.6rem;left:40%;top:40%')}`,
    path: ROW },
  { x: 18.5, y: 23, w: 29, h: 17, shape: 'polygon(3% 40%, 16% 16%, 40% 6%, 66% 8%, 88% 18%, 99% 44%, 94% 72%, 74% 92%, 46% 98%, 20% 92%, 4% 72%)',
    top: 'radial-gradient(ellipse at 45% 40%, #f6d898, #e2b46c 70%, #d29a52)', side: 'linear-gradient(#c58a55, #8a5530)', sign: 'עולם 2: מדבר', signPos: 'right:34%;bottom:-2.6rem;background:linear-gradient(#b07a45,#80502a);border:.2rem solid #4a2c14', node: 'n-desert',
    deco: `${img('obstacle_cactus', 'deco" style="width:3rem;left:0%;top:30%')}${img('obstacle_cactus', 'deco" style="width:2.6rem;right:0%;top:14%')}${img('obstacle_desert_bones', 'deco" style="width:4.6rem;left:40%;top:40%')}${img('enemy_scorpion', 'deco" style="width:3.4rem;right:30%;top:-10%')}`,
    path: ROW },
  { x: 53.5, y: 22.5, w: 27.5, h: 17.5, shape: 'polygon(4% 36%, 18% 14%, 42% 4%, 68% 8%, 90% 20%, 98% 46%, 92% 74%, 70% 94%, 42% 97%, 16% 88%, 2% 64%)',
    top: 'radial-gradient(ellipse at 55% 58%, rgba(255,140,40,.7), transparent 22%), repeating-linear-gradient(28deg, transparent 0 3.3rem, rgba(255,120,30,.8) 3.3rem 3.45rem), repeating-linear-gradient(97deg, transparent 0 4.1rem, rgba(255,120,30,.8) 4.1rem 4.25rem), repeating-linear-gradient(152deg, #3e3634 0 3.7rem, rgba(255,120,30,.8) 3.7rem 3.85rem)',
    side: 'linear-gradient(#3a2a24, #1c1210)', sign: 'עולם 4: לבה', signPos: 'right:34%;bottom:-2.6rem;background:linear-gradient(#c8502a,#8a2e16);border:.2rem solid #4a1608', node: 'n-lava',
    deco: `${img('obstacle_lava_rock', 'deco" style="width:4rem;right:-4%;top:-14%')}${img('obstacle_lava_rock', 'deco" style="width:3rem;left:42%;top:44%')}${img('enemy_fire_bat', 'deco" style="width:5rem;right:36%;top:-26%')}`,
    path: ROW },
];
const ISLAND_ORDER = [0, 2, 1, 3]; // forest, desert, snow, lava -> drawing order (desert over forest)

export function levelsHtml(p: Progress): string {
  const cur = nextLevel(p);
  const flies = Array.from({ length: 14 }, (_, i) => `<span class="fly" style="left:${(i * 37) % 100}%;top:${(i * 53) % 90 + 5}%;animation-delay:${-i * 0.7}s"></span>`).join('');
  const html = ISLAND_ORDER.map((di) => {
    const d = ISLANDS[di];
    const world = di === 0 ? 0 : di === 1 ? 2 : di === 2 ? 1 : 3;
    const pts = d.path.map(([x, y]) => `${x},${y}`).join(' ');
    const nodes = d.path.map(([x, y], i) => {
      const n = world * LEVELS_PER_WORLD + i + 1;
      const open = isUnlocked(p, n);
      const st = p.stars[n - 1];
      const stars = open && st > 0 ? `<span class="stars">${[0, 1, 2].map((k) => I.star(k < st)).join('')}</span>` : '';
      return `<button class="node ${d.node} ${open ? '' : 'locked'} ${n === cur ? 'cur' : ''}" style="left:${x}%;top:${y}%" data-nav ${n === cur ? 'data-default' : ''} data-level="${n}" aria-label="שלב ${levelLabel(n)}" ${open ? '' : 'data-locked="1"'}>${open ? i + 1 : I.lock}${stars}</button>`;
    }).join('');
    return `<div class="island" style="left:${d.x}rem;top:${d.y}rem;width:${d.w}rem;height:${d.h}rem;--shape:${d.shape}">
      <div class="side" style="background:${d.side}"></div><div class="top" style="background:${d.top}"></div>
      ${d.deco}
      <svg class="path" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="rgba(255,255,255,.75)" stroke-width=".7" stroke-dasharray="1.6 1.6" vector-effect="non-scaling-stroke" style="stroke-width:.2rem"/></svg>
      ${nodes}
      <div class="sign" style="${d.signPos}">${d.sign}</div>
    </div>`;
  }).join('');
  return `${flies}
  <div class="map">${html}</div>
  <div class="ribbon">${img('icon_map')} בחירת שלב</div>
  <button class="btn glass" style="position:absolute;left:1.6rem;top:1.6rem" data-nav data-act="back">חזרה ${I.back}</button>
  <div style="position:absolute;right:1.6rem;top:1.6rem">${coinPill(p)}</div>
  <div class="footer">בחר שלב כדי להתחיל</div>`;
}

// ---------- in-game HUD ----------
export function hudHtml(n: number, touch: boolean): string {
  const C = 2 * Math.PI * 42;
  return `
  <div class="pill hud-level">שלב <span class="ltr">${levelLabel(n)}</span></div>
  <button class="btn glass hud-pause" data-act="pause" aria-label="השהיה">השהיה ${img('icon_pause')}</button>
  <div class="hud-center">
    <div class="ring" data-ring>
      <svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="46" stroke-width="3"/><circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="9"/>
      <circle class="fg" cx="50" cy="50" r="42" stroke-width="9" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="0"/></svg>
      ${img('food_apple')}
      <span class="hunger-label">רעב</span>
    </div>
    <div class="hud-bar"><span>ניקוד: <span class="ltr" data-score>0</span></span><span class="sep"></span><span class="len">אורך: <span class="ltr"><b data-len>4</b>/${level(n).target}</span></span><span class="sep"></span><span class="coin">${img('icon_coin')}<span class="ltr" data-hcoins>0</span></span></div>
  </div>
  ${touch ? `<button class="touch l" data-touch="left" aria-label="שמאלה">${img('icon_arrow_left')}</button><button class="touch r" data-touch="right" aria-label="ימינה">${img('icon_arrow_right')}</button>` : ''}`;
}

export function pauseHtml(score: number, len: number): string {
  return `<div class="dim"></div><div class="overlay"><div class="panel woodp">
    <h1>המשחק מושהה<br>${img('icon_pause', 'pz')} השהיה</h1>
    <div class="meta">ניקוד נוכחי: <span class="ltr">${fmt(score)}</span><br>אורך: <span class="ltr">${len}</span></div>
    <div class="stack">
      <button class="btn green" data-nav data-default data-act="resume">המשך ${img('icon_play')}</button>
      <button class="btn brown" data-nav data-act="restart">התחל מחדש ${I.restart}</button>
      <button class="btn brown" data-nav data-act="settings">הגדרות ${img('icon_settings')}</button>
      <button class="btn red" data-nav data-act="menu">יציאה לתפריט ${I.home}</button>
    </div></div></div>`;
}

export function completeHtml(score: number, len: number, coins: number, hasNext: boolean, stars: number): string {
  return `<div class="dim" style="background:rgba(6,12,16,.35)"></div><div class="overlay"><div class="panel gold">
    <h1>שלב הושלם!</h1>
    <div class="bigstars">${[0, 1, 2].map((i) => `<div class="slot">${I.star(i < stars)}</div>`).join('')}</div>
    <div class="stats">
      <div class="row">${I.trophy} ניקוד: <span class="ltr">${fmt(score)}</span></div>
      <div class="row">${I.ruler} אורך סופי: <span class="ltr">${len}</span></div>
      <div class="row">${img('icon_coin')} בונוס: <span class="ltr">+${fmt(coins)}</span> מטבעות</div>
    </div>
    <div class="acts">
      <button class="btn brown home" data-nav data-act="menu">${I.home}<span>תפריט</span></button>
      <button class="btn brown again" data-nav data-act="restart">שוב ${I.restart}</button>
      ${hasNext ? `<button class="btn green next" data-nav data-default data-act="next">שלב הבא ${I.chevronL}</button>` : `<button class="btn green next" data-nav data-default data-act="levels">כל השלבים ${img('icon_map')}</button>`}
    </div></div></div>`;
}

const REASONS: Record<string, string> = {
  wall: 'פגעת בגדר', obstacle: 'נתקעת במכשול', self: 'נשכת את הזנב של עצמך', enemy: 'האויב תפס אותך', hunger: 'הנחש היה רעב מדי',
};
export function gameOverHtml(score: number, best: number, len: number, reason: string): string {
  return `<div class="dim"></div><div class="overlay"><div class="panel maroon">
    ${I.heart}
    <h1>הנחש נתפס!</h1>
    <div class="meta">המשחק נגמר</div>
    <div class="reason">${REASONS[reason] ?? ''}</div>
    <div class="rows">
      <div class="row">${img('food_berries')} ניקוד: <span class="ltr">${fmt(score)}</span></div>
      <div class="row">${I.crown} שיא אישי: <span class="ltr">${fmt(best)}</span></div>
      <div class="row">${img('snake_tail_2')} אורך סופי: <span class="ltr">${len}</span></div>
    </div>
    <button class="btn orange retry" data-nav data-default data-act="restart">נסה שוב ${I.restart}</button>
    <div class="two">
      <button class="btn brown" data-nav data-act="shop">חנות ${I.cart}</button>
      <button class="btn brown" data-nav data-act="menu">תפריט ${I.home}</button>
    </div></div></div>`;
}

// ---------- shop ----------
const SHOP_ORDER = ['classic', 'gold', 'tiger', 'robot', 'dragon', 'rainbow']; // left-to-right rows, as in mockup 10
export function shopHtml(p: Progress, thumbs: Record<string, string>): string {
  const cards = SHOP_ORDER.map((id) => {
    const s = SKINS.find((k) => k.id === id)!;
    const owned = p.owned.includes(s.id), sel = p.skin === s.id;
    let bar: string;
    if (sel) bar = `<span class="free">${s.price ? '' : 'בחינם'}</span><span class="chosen">נבחר ${I.check}</span>`;
    else if (owned) bar = `<span class="free">${s.price ? 'שלך' : 'בחינם'}</span><button class="btn yellow" data-nav data-skin="${s.id}">בחר</button>`;
    else bar = `<span class="price">${img('icon_coin')}${fmt(s.price)}</span><button class="btn yellow" data-nav data-buy="${s.id}">רכוש</button>`;
    return `<div class="card ${sel ? 'sel' : ''} ${!owned && p.coins < s.price ? 'poor' : ''}" data-card="${s.id}"><h2>${s.name}</h2><div class="pic">${thumbs[s.id] ? `<img src="${thumbs[s.id]}" alt="">` : ''}</div><div class="bar">${bar}</div></div>`;
  }).join('');
  return `<div class="shopbar"><button class="btn glass backb" data-nav data-act="back">${I.chevronL} חזרה</button><h1>${img('icon_skins')} חנות סקינים</h1><div class="coinsp">${coinPill(p)}</div></div>
  <div class="cards">${cards}</div>
  <div class="preview" data-preview></div>`;
}

// ---------- settings ----------
export function settingsHtml(s: Progress['settings'], version: string): string {
  const sw = (k: string, on: boolean) => `<button class="switch ${on ? 'on' : ''}" data-nav data-switch="${k}" role="switch" aria-checked="${on}"><span>${on ? 'פעיל' : 'כבוי'}</span><span class="tr"></span></button>`;
  const seg = (k: string, label: string, icon: string) => `<button class="${s.control === k ? 'on' : ''}" data-nav data-control="${k}">${icon}${label}</button>`;
  return `<div class="dim"></div><div class="overlay"><div class="panel board">
    <div class="head">${img('icon_settings')} הגדרות</div>
    <div class="rows">
      <div class="srow"><span class="lab">${I.sound} מוזיקה</span>${sw('music', s.music)}</div>
      <div class="srow"><span class="lab">${I.sound} צלילים</span>${sw('sfx', s.sfx)}</div>
      <div class="srow"><span class="lab">${I.vibrate} רטט</span>${sw('vibe', s.vibe)}</div>
      <div class="srow"><span class="lab">סוג בקרה</span><div class="seg">${seg('keyboard', 'מקלדת', I.keyboard)}${seg('touch', 'מגע', I.touch)}${seg('pad', 'שלט', I.pad)}</div></div>
      <div class="srow"><span class="lab">${I.monitor} גרפיקה</span><div class="seg">${(['auto', 'low', 'medium', 'high'] as const).map((q) => `<button class="${s.quality === q ? 'on' : ''}" data-nav data-quality="${q}">${({ auto: 'אוטומטי', low: 'נמוכה', medium: 'בינונית', high: 'גבוהה' })[q]}</button>`).join('')}</div></div>
      <div class="srow"><span class="lab">${I.globe} שפה</span><button class="select" data-nav data-act="lang">עברית ${I.caret}</button></div>
    </div>
    <div class="acts">
      <button class="reset" data-nav data-act="reset">איפוס</button>
      <button class="btn brown" data-nav data-act="back">חזרה ${I.back}</button>
      <button class="btn green" data-nav data-default data-act="save">שמור ${I.check}</button>
    </div>
    <div class="ver">גרסה <span class="ltr">${version}</span></div>
  </div></div>`;
}

export function modalHtml(title: string, text: string, buttons: { act: string; label: string; cls: string }[]): string {
  return `<div class="modal"><div class="panel woodp"><h1 style="font-size:2.2rem">${title}</h1><div class="meta">${text}</div>
    <div class="acts">${buttons.map((b, i) => `<button class="btn ${b.cls}" data-nav ${i === 0 ? 'data-default' : ''} data-modal="${b.act}">${b.label}</button>`).join('')}</div></div></div>`;
}
