// הנחש הרעב — app shell: screens, game loop (one clock: performance.now), input routing, saving.
import '@fontsource/heebo/400.css';
import '@fontsource/heebo/700.css';
import '@fontsource/heebo/800.css';
import '@fontsource/heebo/900.css';
import './ui/style.css';
import { audio } from './audio';
import { autopilot } from './core/autopilot';
import { Game } from './core/game';
import { level, starsFor, TOTAL_LEVELS } from './core/levels';
import { buySkin, completeLevel, defaultProgress, parseProgress, type Progress, recordScore } from './core/progress';
import { skin, SKINS, type SkinId } from './core/skins';
import { detectQuality, GameView, type Quality } from './game/view';
import { loadProps } from './game/props';
import { focusEl, Input, type NavDir, spatialNav } from './input';
import { checkUpdates, exitApp, installDesktopUpdate, isTouch, loadRaw, onBackButton, openExternal, platform, saveRaw, type UpdateOffer, VERSION, vibrate, wantFullscreen } from './platform/platform';
import { I, img, SVG_DEFS } from './ui/icons';
import { completeHtml, fmt, gameOverHtml, hudHtml, levelsHtml, modalHtml, pauseHtml, settingsHtml, shopHtml, titleHtml } from './ui/screens';
import { SkinPreview } from './ui/shop3d';

type ScreenId = 'title' | 'levels' | 'shop' | 'settings' | 'game';
type Phase = 'intro' | 'play' | 'paused' | 'dying' | 'won' | 'lost';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;

class App {
  p: Progress = defaultProgress();
  view: GameView;
  input: Input;
  screen: ScreenId = 'title';
  prevScreen: ScreenId = 'title';
  settingsFrom: ScreenId | 'pause' = 'title';
  game: Game | null = null;
  demo: Game | null = null;
  phase: Phase = 'intro';
  phaseT = 0;
  levelN = 1;
  autopilot = false;
  /** test hook: simulation steps per frame (keeps e2e fast on a slow / shared GPU) */
  simSteps = 1;
  private last = performance.now();
  private ui = $('#ui');
  private els: Record<string, HTMLElement> = {};
  private preview: SkinPreview | null = null;
  private thumbs: Record<string, string> = {};
  private turning = 0;
  private draftSettings: Progress['settings'] | null = null;
  private forcedQuality = false;
  private fpsT = 0; private fpsN = 0; private slowSecs = 0;
  /** fps measured over the last second (test hook too) */
  fps = 60;
  private lastCount = -1;
  private warnT = 0;
  private hudCache = { score: -1, len: -1, hunger: -1, coins: -1 };
  private modalCb: ((act: string) => void) | null = null;

  constructor() {
    document.body.insertAdjacentHTML('afterbegin', SVG_DEFS + `<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffcf4a"/><stop offset="1" stop-color="#ff7a1a"/></linearGradient></defs></svg>`);
    for (const id of ['title', 'levels', 'shop', 'settings', 'hud', 'pause', 'complete', 'gameover', 'modal']) {
      const d = document.createElement('div');
      d.className = 'screen'; d.id = id;
      this.ui.append(d);
      this.els[id] = d;
    }
    this.view = new GameView($('#gl') as HTMLCanvasElement);
    this.input = new Input({
      nav: (d) => this.nav(d), ok: () => this.ok(), back: () => this.back(), pause: () => this.togglePause(),
      any: () => this.firstTouch(),
    });
    this.ui.addEventListener('click', (e) => this.click(e));
    this.ui.addEventListener('pointerdown', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-touch]');
      if (t) { e.preventDefault(); t.setPointerCapture(e.pointerId); this.setTouch(t, true); }
    });
    const up = (e: PointerEvent) => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-touch]'); if (t) this.setTouch(t, false); };
    this.ui.addEventListener('pointerup', up);
    this.ui.addEventListener('pointercancel', up);
    this.ui.addEventListener('lostpointercapture', up as EventListener);
    window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') document.body.classList.remove('pad', 'keys'); });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    onBackButton(() => this.back(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.screen === 'game' && this.phase === 'play') this.pause(); });
    if (Math.min(window.innerWidth, window.innerHeight) < 500) document.body.classList.add('small-screen');
  }

  async init(): Promise<void> {
    this.p = parseProgress(await loadRaw(), isTouch() ? 'touch' : 'keyboard');
    audio.setMusic(this.p.settings.music);
    audio.setSfx(this.p.settings.sfx);
    await document.fonts.load('800 40px Heebo').catch(() => undefined);
    await loadProps();
    const qp = new URLSearchParams(location.search).get('quality');
    this.forcedQuality = qp === 'low' || qp === 'medium' || qp === 'high';
    this.view.setQuality(this.forcedQuality ? (qp as Quality) : this.p.settings.quality === 'auto' ? detectQuality(this.view.renderer) : this.p.settings.quality);
    this.startDemo();
    this.show('title');
    const loading = document.getElementById('loading');
    if (loading) { loading.style.opacity = '0'; setTimeout(() => loading.remove(), 450); }
    checkUpdates((u) => this.offerUpdate(u));
    requestAnimationFrame((t) => this.loop(t));
  }

  save(): void { saveRaw(JSON.stringify(this.p)); }

  private firstTouch(): void {
    audio.unlock();
    wantFullscreen();
    const d = this.input.lastDevice;
    document.body.classList.toggle('pad', d === 'pad');
    document.body.classList.toggle('keys', d === 'keyboard');
  }

  // ---------------- screens ----------------
  show(id: ScreenId): void {
    if (id !== this.screen) this.prevScreen = this.screen;
    this.screen = id;
    for (const k of ['title', 'levels', 'shop', 'settings', 'hud']) this.els[k].classList.remove('on');
    if (id !== 'game') for (const k of ['pause', 'complete', 'gameover']) this.els[k].classList.remove('on');
    this.input.gameActive = false;
    const glVisible = id === 'title' || id === 'game' || id === 'settings';
    ($('#gl') as HTMLElement).style.visibility = glVisible ? 'visible' : 'hidden';
    if (id !== 'shop') { this.preview?.dispose(); this.preview = null; }
    const el = this.els[id === 'game' ? 'hud' : id];
    if (id === 'title') { el.innerHTML = titleHtml(this.p, this.p.settings.music || this.p.settings.sfx); audio.play(4); }
    if (id === 'levels') { el.innerHTML = levelsHtml(this.p); audio.play(4); }
    if (id === 'shop') this.renderShop();
    if (id === 'settings') { this.draftSettings = { ...this.p.settings }; el.innerHTML = settingsHtml(this.draftSettings, VERSION); }
    el.classList.add('on');
    if (id !== 'game') this.focusDefault(el);
  }

  private focusDefault(root: HTMLElement): void {
    const d = root.querySelector<HTMLElement>('[data-default]') ?? root.querySelector<HTMLElement>('[data-nav]');
    if (d) setTimeout(() => focusEl(d), 30);
  }

  private activeRoot(): HTMLElement | null {
    if (this.els.modal.classList.contains('on')) return this.els.modal;
    if (this.screen === 'game') {
      for (const k of ['pause', 'complete', 'gameover']) if (this.els[k].classList.contains('on')) return this.els[k];
      return null;
    }
    return this.els[this.screen];
  }

  private nav(d: NavDir): void {
    const r = this.activeRoot();
    if (!r) return;
    document.body.classList.toggle('pad', this.input.lastDevice === 'pad');
    document.body.classList.toggle('keys', this.input.lastDevice === 'keyboard');
    spatialNav(r, d);
    audio.click();
  }

  private ok(): void {
    const r = this.activeRoot();
    if (!r) return;
    const a = document.activeElement as HTMLElement | null;
    if (a && r.contains(a) && a.dataset.nav !== undefined) a.click();
    else this.focusDefault(r);
  }

  back(hardware = false): void {
    if (this.els.modal.classList.contains('on')) { this.closeModal('no'); return; }
    switch (this.screen) {
      case 'title': if (hardware) exitApp(); break;
      case 'levels': case 'shop': this.goBackFromSub(); break;
      case 'settings': this.closeSettings(false); break;
      case 'game':
        if (this.phase === 'play' || this.phase === 'intro') this.pause();
        else if (this.phase === 'paused') this.resume();
        else if (this.phase === 'won' || this.phase === 'lost') this.toLevels();
        break;
    }
  }

  private goBackFromSub(): void {
    if (this.screen === 'shop' && this.prevScreen === 'game') { this.toTitle(); return; }
    this.show(this.prevScreen === 'levels' && this.screen === 'shop' ? 'levels' : 'title');
  }

  private click(e: Event): void {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button, [data-nav]');
    if (!t || !this.ui.contains(t)) return;
    audio.unlock();
    if (t.dataset.touch) return;
    if (t.dataset.modal) { this.closeModal(t.dataset.modal); return; }
    audio.click();
    if (t.dataset.level) {
      const n = Number(t.dataset.level);
      if (t.dataset.locked) { this.toast('השלב נעול — סיים קודם את השלב הקודם'); audio.warn(); return; }
      this.startLevel(n);
      return;
    }
    if (t.dataset.buy) { this.buy(t.dataset.buy as SkinId); return; }
    if (t.dataset.skin) { this.p.skin = t.dataset.skin as SkinId; this.save(); this.renderShop(); return; }
    if (t.dataset.switch && this.draftSettings) {
      const k = t.dataset.switch as 'music' | 'sfx' | 'vibe';
      this.draftSettings[k] = !this.draftSettings[k];
      t.classList.toggle('on', this.draftSettings[k]);
      t.setAttribute('aria-checked', String(this.draftSettings[k]));
      t.querySelector('span')!.textContent = this.draftSettings[k] ? 'פעיל' : 'כבוי';
      if (k === 'music') audio.setMusic(this.draftSettings.music);
      if (k === 'sfx') audio.setSfx(this.draftSettings.sfx);
      if (k === 'vibe' && this.draftSettings.vibe) vibrate(40);
      return;
    }
    if (t.dataset.quality && this.draftSettings) {
      this.draftSettings.quality = t.dataset.quality as Progress['settings']['quality'];
      t.parentElement!.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === t));
      return;
    }
    if (t.dataset.control && this.draftSettings) {
      this.draftSettings.control = t.dataset.control as Progress['settings']['control'];
      t.parentElement!.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === t));
      return;
    }
    switch (t.dataset.act) {
      case 'play': this.startLevel(this.nextPlayable()); break;
      case 'levels': case 'trophy': this.show('levels'); break;
      case 'shop': if (this.screen === 'game') this.prevScreen = 'game'; this.show('shop'); break;
      case 'settings': this.openSettings(); break;
      case 'sound': {
        const on = !(this.p.settings.music || this.p.settings.sfx);
        this.p.settings.music = on; this.p.settings.sfx = on; this.save();
        audio.setMusic(on); audio.setSfx(on);
        t.innerHTML = on ? I.sound : I.mute;
        break;
      }
      case 'back': this.back(); break;
      case 'pause': this.pause(); break;
      case 'resume': this.resume(); break;
      case 'restart': this.startLevel(this.levelN); break;
      case 'next': this.startLevel(Math.min(TOTAL_LEVELS, this.levelN + 1)); break;
      case 'menu': this.toTitle(); break;
      case 'save': this.closeSettings(true); break;
      case 'lang': this.toast('עברית היא השפה היחידה כרגע'); break;
      case 'reset':
        this.modal('איפוס התקדמות', 'למחוק את כל הכוכבים, המטבעות והסקינים?', [{ act: 'yes', label: 'אפס', cls: 'red' }, { act: 'no', label: 'ביטול', cls: 'brown' }], (a) => {
          if (a !== 'yes') return;
          const s = this.p.settings;
          this.p = defaultProgress(s.control); this.p.settings = s; this.save();
          this.toast('ההתקדמות אופסה');
        });
        break;
    }
  }

  private nextPlayable(): number {
    for (let n = 1; n <= TOTAL_LEVELS; n++) if (this.p.stars[n - 1] === 0) return n;
    return TOTAL_LEVELS;
  }

  toTitle(): void {
    this.game = null;
    this.startDemo();
    this.show('title');
  }
  toLevels(): void {
    this.game = null;
    this.startDemo();
    this.show('levels');
  }

  private openSettings(): void {
    this.settingsFrom = this.screen === 'game' ? 'pause' : (this.screen as ScreenId);
    if (this.settingsFrom === 'pause') this.els.pause.classList.remove('on');
    this.show('settings');
  }
  private closeSettings(save: boolean): void {
    if (save && this.draftSettings) {
      const qc = this.draftSettings.quality !== this.p.settings.quality;
      this.p.settings = this.draftSettings; this.save();
      if (qc && !this.forcedQuality) this.view.setQuality(this.p.settings.quality === 'auto' ? detectQuality(this.view.renderer) : this.p.settings.quality);
    }
    audio.setMusic(this.p.settings.music); audio.setSfx(this.p.settings.sfx);
    if (this.settingsFrom === 'pause' && this.game) {
      this.els.settings.classList.remove('on');
      this.screen = 'game';
      this.els.hud.innerHTML = hudHtml(this.levelN, this.showTouch());
      this.hudCache = { score: -1, len: -1, hunger: -1, coins: -1 };
      this.els.hud.classList.add('on');
      this.showPause();
    } else this.show(this.settingsFrom === 'pause' ? 'title' : this.settingsFrom);
  }

  private renderShop(): void {
    if (!this.preview) this.preview = new SkinPreview(skin(this.p.skin));
    if (!Object.keys(this.thumbs).length) for (const s of SKINS) this.thumbs[s.id] = this.preview.thumbnail(s);
    const focused = (document.activeElement as HTMLElement | null)?.closest('[data-card]')?.getAttribute('data-card');
    this.els.shop.innerHTML = shopHtml(this.p, this.thumbs);
    this.preview.setSkin(skin(this.p.skin));
    $('[data-preview]', this.els.shop).append(this.preview.canvas);
    const again = focused ? this.els.shop.querySelector<HTMLElement>(`[data-card="${focused}"] [data-nav]`) : null;
    if (again) focusEl(again);
    else this.focusDefault(this.els.shop);
  }

  private buy(id: SkinId): void {
    const s = skin(id);
    if (this.p.coins < s.price) { this.toast(`חסרים לך ${fmt(s.price - this.p.coins)} מטבעות`); audio.warn(); return; }
    this.modal(`לרכוש את ${s.name}?`, `המחיר: ${fmt(s.price)} מטבעות`, [{ act: 'yes', label: 'רכוש', cls: 'green' }, { act: 'no', label: 'ביטול', cls: 'brown' }], (a) => {
      if (a !== 'yes') return;
      if (buySkin(this.p, id)) { this.save(); audio.coins(5); this.toast(`הסקין ${s.name} נבחר`); this.renderShop(); }
    });
  }

  toast(text: string): void {
    document.querySelector('.toast')?.remove();
    const d = document.createElement('div');
    d.className = 'toast'; d.textContent = text;
    this.ui.append(d);
    setTimeout(() => d.remove(), 2200);
  }

  modal(title: string, text: string, buttons: { act: string; label: string; cls: string }[], cb: (act: string) => void): void {
    this.modalCb = cb;
    this.els.modal.innerHTML = modalHtml(title, text, buttons);
    this.els.modal.classList.add('on');
    this.focusDefault(this.els.modal);
  }
  private closeModal(act: string): void {
    this.els.modal.classList.remove('on');
    this.els.modal.innerHTML = '';
    const cb = this.modalCb; this.modalCb = null;
    cb?.(act);
    const r = this.activeRoot();
    if (r) this.focusDefault(r);
  }

  private offerUpdate(u: UpdateOffer): void {
    if (this.screen === 'game' && this.phase === 'play') { setTimeout(() => this.offerUpdate(u), 5000); return; }
    if (u.action === 'download') {
      this.modal('יש גרסה חדשה', `גרסה <span class="ltr">${u.version}</span> זמינה להורדה (הגרסה שלך: <span class="ltr">${VERSION}</span>)`,
        [{ act: 'yes', label: 'הורד עדכון', cls: 'green' }, { act: 'no', label: 'אחר כך', cls: 'brown' }], (a) => { if (a === 'yes') openExternal(u.url); });
    } else {
      this.modal('יש גרסה חדשה', `גרסה <span class="ltr">${u.version}</span> הורדה ומוכנה להתקנה`,
        [{ act: 'yes', label: 'הפעל מחדש ועדכן', cls: 'green' }, { act: 'no', label: 'אחר כך', cls: 'brown' }], (a) => { if (a === 'yes') installDesktopUpdate(); });
    }
  }

  // ---------------- game flow ----------------
  private showTouch(): boolean { return this.p.settings.control === 'touch' || this.input.lastDevice === 'touch'; }

  private startDemo(): void {
    const g = new Game(1, Date.now());
    g.def = { ...g.def, target: 9999 };
    g.noHunger = true; g.invincible = true;
    this.demo = g;
    this.view.load(g, skin(this.p.skin), 'demo');
  }

  startLevel(n: number): void {
    this.levelN = n;
    this.game = new Game(n, Date.now());
    this.view.load(this.game, skin(this.p.skin), 'play');
    this.show('game');
    this.els.hud.innerHTML = hudHtml(n, this.showTouch());
    this.hudCache = { score: -1, len: -1, hunger: -1, coins: -1 };
    for (const k of ['pause', 'complete', 'gameover']) { this.els[k].classList.remove('on'); this.els[k].innerHTML = ''; }
    this.phase = 'intro'; this.phaseT = 0; this.lastCount = -1;
    this.input.reset();
    this.input.gameActive = true;
    (document.activeElement as HTMLElement | null)?.blur?.();
    audio.play(level(n).world);
    this.banner();
  }

  private banner(): void {
    const d = level(this.levelN);
    const enemy = ['enemy_glowing_eyes', 'enemy_scorpion', 'enemy_wolf', 'enemy_fire_bat'][d.world];
    this.els.hud.querySelector('.banner')?.remove();
    this.els.hud.insertAdjacentHTML('beforeend', `<div class="banner"><div class="big">שלב <span class="ltr">${d.world + 1}-${d.idx}</span></div>
      <div class="sub">יעד: אורך <span class="ltr">${d.target}</span> &nbsp;·&nbsp; היזהר! ${img(enemy)}</div><div class="count" data-count></div></div>`);
  }

  pause(): void {
    if (this.screen !== 'game' || (this.phase !== 'play' && this.phase !== 'intro')) return;
    this.phase = 'paused';
    this.input.gameActive = false;
    this.input.reset();
    this.showPause();
  }
  private showPause(): void {
    const g = this.game!;
    this.els.pause.innerHTML = pauseHtml(g.score, g.snake.length);
    this.els.pause.classList.add('on');
    this.focusDefault(this.els.pause);
  }
  resume(): void {
    if (this.phase !== 'paused') return;
    this.els.pause.classList.remove('on');
    this.phase = this.phaseT < 3.2 && this.game!.time === 0 ? 'intro' : 'play';
    this.input.gameActive = true;
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.last = performance.now();
  }
  togglePause(): void {
    if (this.screen !== 'game') return;
    if (this.phase === 'paused') this.resume(); else this.pause();
  }

  private setTouch(t: HTMLElement, down: boolean): void {
    t.classList.toggle('down', down);
    if (t.dataset.touch === 'left') this.input.touchLeft = down; else this.input.touchRight = down;
    if (down && this.p.settings.vibe) vibrate(8);
  }

  private onWin(): void {
    const g = this.game!;
    this.phase = 'won'; this.phaseT = 0;
    this.input.gameActive = false;
    audio.win();
    this.view.winFx();
    if (this.p.settings.vibe) vibrate(60);
    const stars = starsFor(g.hungerAtWin);
    const { coins } = completeLevel(this.p, this.levelN, stars, g.score);
    this.save();
    setTimeout(() => {
      if (this.game !== g) return;
      this.els.complete.innerHTML = completeHtml(g.score, g.snake.length, coins, this.levelN < TOTAL_LEVELS, stars);
      this.els.complete.classList.add('on');
      const sl = this.els.complete.querySelectorAll('.bigstars .ic');
      sl.forEach((s, i) => setTimeout(() => { s.classList.add('show'); if (i < stars) audio.star(i); }, 350 + i * 320));
      setTimeout(() => audio.coins(4), 1400);
      this.confetti();
      this.focusDefault(this.els.complete);
    }, 1100);
  }

  private onDie(reason: string): void {
    const g = this.game!;
    this.phase = 'dying'; this.phaseT = 0;
    this.input.gameActive = false;
    audio.lose();
    this.view.deathFx();
    if (this.p.settings.vibe) vibrate(250);
    recordScore(this.p, this.levelN, g.score);
    this.save();
    setTimeout(() => {
      if (this.game !== g) return;
      this.phase = 'lost';
      this.els.gameover.innerHTML = gameOverHtml(g.score, Math.max(...this.p.best), g.snake.length, reason);
      this.els.gameover.classList.add('on');
      this.focusDefault(this.els.gameover);
    }, 1500);
  }

  private confetti(): void {
    const cols = ['#ffd23a', '#6fd56a', '#5fc8ff', '#ff6ab0', '#ff8a3a'];
    for (let i = 0; i < 60; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = `${Math.random() * 100}%`;
      c.style.background = cols[i % cols.length];
      c.style.animationDuration = `${2.2 + Math.random() * 2}s`;
      c.style.animationDelay = `${Math.random() * 0.8}s`;
      this.els.complete.append(c);
      setTimeout(() => c.remove(), 5200);
    }
  }

  private popText(x: number, z: number, text: string): void {
    const p = this.view.project(x, 1.2, z);
    const d = document.createElement('div');
    d.className = 'pop';
    d.textContent = text;
    d.style.left = `${p.x}px`; d.style.top = `${p.y}px`;
    this.els.hud.append(d);
    setTimeout(() => d.remove(), 1000);
  }

  private updateHud(): void {
    const g = this.game!;
    const c = this.hudCache;
    const root = this.els.hud;
    if (g.score !== c.score) { c.score = g.score; $('[data-score]', root).textContent = fmt(g.score); }
    if (g.snake.length !== c.len) { c.len = g.snake.length; $('[data-len]', root).textContent = String(Math.min(g.snake.length, g.def.target)); }
    if (this.p.coins !== c.coins) { c.coins = this.p.coins; $('[data-hcoins]', root).textContent = fmt(this.p.coins); }
    const h = Math.round(g.hunger * 200) / 200;
    if (h !== c.hunger) {
      c.hunger = h;
      const C = 2 * Math.PI * 42;
      $('.ring .fg', root).setAttribute('stroke-dashoffset', String((C * (1 - h)).toFixed(1)));
      $('[data-ring]', root).classList.toggle('low', h < 0.25);
    }
  }

  // ---------------- main loop ----------------
  private loop(now: number): void {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.input.poll(now);
    this.autoQuality(dt);
    if (this.screen === 'game' && this.game) this.tickGame(dt);
    else if (this.demo && (this.screen === 'title' || this.screen === 'settings')) {
      this.demo.step(dt, autopilot(this.demo));
      this.demo.events.length = 0;
    }
    if (this.screen === 'shop' && this.preview) {
      const box = $('[data-preview]', this.els.shop).getBoundingClientRect();
      if (box.width > 0) this.preview.live(dt, box.width, box.height);
    } else if (($('#gl') as HTMLElement).style.visibility !== 'hidden') this.view.frame(this.screen === 'game' && this.phase === 'paused' ? 0 : dt);
    requestAnimationFrame((t) => this.loop(t));
  }

  /** Auto quality: while playing, drop one level after ~4 s under 45 fps (only when the setting is "auto"). */
  private autoQuality(dt: number): void {
    this.fpsT += dt; this.fpsN++;
    if (this.fpsT < 1) return;
    this.fps = this.fpsN / this.fpsT; this.fpsT = 0; this.fpsN = 0;
    const playing = this.screen === 'game' && this.phase !== 'paused' && !document.hidden;
    if (this.forcedQuality || this.p.settings.quality !== 'auto' || !playing) { this.slowSecs = 0; return; }
    this.slowSecs = this.fps < 45 ? this.slowSecs + 1 : 0;
    if (this.slowSecs >= 4 && this.view.quality !== 'low') {
      this.view.setQuality(this.view.quality === 'high' ? 'medium' : 'low');
      this.slowSecs = 0;
    }
  }

  private tickGame(dt: number): void {
    const g = this.game!;
    this.phaseT += dt;
    if (this.phase === 'intro') {
      const left = 3 - Math.floor(this.phaseT / 0.8);
      const cnt = this.els.hud.querySelector<HTMLElement>('[data-count]');
      if (left !== this.lastCount && cnt) {
        this.lastCount = left;
        cnt.textContent = left > 0 ? String(left) : 'צא לדרך!';
        cnt.style.animation = 'none'; void cnt.offsetWidth; cnt.style.animation = 'pop .3s ease-out';
        if (left > 0) audio.click(); else audio.star(2);
      }
      if (this.phaseT > 3.2 || this.simSteps > 1) { this.phase = 'play'; this.els.hud.querySelector('.banner')?.remove(); }
    } else if (this.phase === 'play') {
      const turn = this.autopilot ? autopilot(g) : this.input.turn();
      if (turn !== 0 && this.turning === 0) audio.turn();
      this.turning = turn;
      g.step(dt, turn);
      for (let k = 1; k < this.simSteps && g.status === 'play'; k++) g.step(1 / 30, this.autopilot ? autopilot(g) : turn);
      for (const e of g.events) {
        if (e.type === 'eat') {
          audio.eat(e.kind);
          this.view.eatFx(e.x, e.z, e.kind);
          this.popText(e.x, e.z, `+${e.points}`);
          if (this.p.settings.vibe) vibrate(20);
        } else if (e.type === 'die') this.onDie(e.reason);
        else if (e.type === 'win') this.onWin();
      }
      g.events.length = 0;
      if (g.hunger < 0.25 && this.phase === 'play') {
        this.warnT -= dt;
        if (this.warnT <= 0) { audio.warn(); this.warnT = 0.9; }
      }
    } else if (this.phase === 'dying' || this.phase === 'won') {
      // the world keeps living a moment (particles, enemies idle)
    }
    this.updateHud();
  }
}

const app = new App();
app.init();

// test / debug hooks (used by the end-to-end test)
(window as unknown as Record<string, unknown>).__hh = {
  app,
  state: () => ({ screen: app.screen, phase: app.phase, level: app.levelN, score: app.game?.score ?? 0, length: app.game?.snake.length ?? 0, hunger: app.game?.hunger ?? 0, coins: app.p.coins, stars: app.p.stars.slice(), version: VERSION, platform: platform(), fps: Math.round(app.fps), quality: app.view.quality }),
  autopilot: (on: boolean) => { app.autopilot = on; },
  invincible: (on: boolean) => { if (app.game) { app.game.invincible = on; app.game.noHunger = on; } },
  start: (n: number) => app.startLevel(n),
  fast: (k: number) => { app.simSteps = Math.max(1, Math.floor(k)); },
};
