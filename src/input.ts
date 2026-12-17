// Keyboard, touch buttons, Gamepad API (DualSense / Xbox) and Android-forwarded pads; menu spatial navigation.
export type NavDir = 'up' | 'down' | 'left' | 'right';
export interface InputHandlers {
  nav(dir: NavDir): void;
  ok(): void;
  back(): void;
  pause(): void;
  any(): void; // first interaction (audio unlock, fullscreen)
}

interface PadFrame { x: number; left: boolean; right: boolean; up: boolean; down: boolean; ok: boolean; back: boolean; start: boolean }
const emptyPad = (): PadFrame => ({ x: 0, left: false, right: false, up: false, down: false, ok: false, back: false, start: false });

export class Input {
  private keys = new Set<string>();
  touchLeft = false;
  touchRight = false;
  private prevPad = emptyPad();
  private repeatDir: NavDir | null = null;
  private repeatAt = 0;
  // Android native pad state (window.__ibpad)
  private native = new Map<string, { keys: Set<number>; ax: number[] }>();
  lastDevice: 'keyboard' | 'touch' | 'pad' = 'keyboard';
  gameActive = false;

  constructor(private h: InputHandlers) {
    window.addEventListener('keydown', (e) => this.keydown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.touchLeft = this.touchRight = false; });
    window.addEventListener('pointerdown', (e) => { this.h.any(); if (e.pointerType === 'touch') this.lastDevice = 'touch'; }, { capture: true });
    (window as unknown as { __ibpad: (m: { dev: string; k?: number; down?: boolean; ax?: number[] }) => void }).__ibpad = (m) => this.nativePad(m);
  }

  private keydown(e: KeyboardEvent): void {
    this.h.any();
    this.lastDevice = 'keyboard';
    const fresh = !this.keys.has(e.code);
    this.keys.add(e.code);
    const t = e.target as HTMLElement | null;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'SELECT') && !t.dataset.nav;
    switch (e.key) {
      case 'ArrowUp': if (!this.gameActive) { e.preventDefault(); this.h.nav('up'); } break;
      case 'ArrowDown': if (!this.gameActive) { e.preventDefault(); this.h.nav('down'); } break;
      case 'ArrowLeft': e.preventDefault(); if (!this.gameActive) this.h.nav('left'); break;
      case 'ArrowRight': e.preventDefault(); if (!this.gameActive) this.h.nav('right'); break;
      case 'Enter': case ' ':
        if (!typing) { e.preventDefault(); if (fresh || !this.gameActive) this.h.ok(); }
        break;
      case 'Escape': case 'Backspace': case 'BrowserBack': case 'GoBack':
        if (typing && e.key === 'Backspace') break;
        e.preventDefault();
        if (this.gameActive && fresh) this.h.pause(); else if (!this.gameActive) this.h.back();
        break;
      case 'p': case 'P': case 'פ': if (this.gameActive && fresh) this.h.pause(); break;
    }
  }

  /** Turn input: +1 = left, -1 = right, analog in between. */
  turn(): number {
    let t = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) t += 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) t -= 1;
    if (this.touchLeft) t += 1;
    if (this.touchRight) t -= 1;
    const p = this.prevPad;
    if (p.left) t += 1;
    if (p.right) t -= 1;
    if (Math.abs(p.x) > 0.25 && !p.left && !p.right) t -= Math.sign(p.x) * Math.min(1, (Math.abs(p.x) - 0.15) / 0.6);
    return Math.max(-1, Math.min(1, t));
  }

  private nativePad(m: { dev: string; k?: number; down?: boolean; ax?: number[] }): void {
    let d = this.native.get(m.dev);
    if (!d) { d = { keys: new Set(), ax: [] }; this.native.set(m.dev, d); }
    if (m.ax) d.ax = m.ax;
    if (m.k !== undefined) { if (m.down) d.keys.add(m.k); else d.keys.delete(m.k); }
    this.lastDevice = 'pad';
    this.h.any();
  }

  private readPads(): PadFrame {
    const f = emptyPad();
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp || !gp.connected) continue;
      const b = (i: number) => !!gp.buttons[i]?.pressed;
      const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
      if (Math.abs(ax) > Math.abs(f.x)) f.x = ax;
      f.left ||= b(14); f.right ||= b(15); f.up ||= b(12) || ay < -0.6; f.down ||= b(13) || ay > 0.6;
      f.ok ||= b(0); f.back ||= b(1); f.start ||= b(9);
    }
    for (const d of this.native.values()) {
      const k = (c: number) => d.keys.has(c);
      const [x = 0, y = 0, hx = 0, hy = 0] = d.ax;
      if (Math.abs(x) > Math.abs(f.x)) f.x = x;
      f.left ||= k(21) || hx < -0.5; f.right ||= k(22) || hx > 0.5;
      f.up ||= k(19) || hy < -0.5 || y < -0.6; f.down ||= k(20) || hy > 0.5 || y > 0.6;
      f.ok ||= k(96) || k(23) || k(99); f.back ||= k(97) || k(4); f.start ||= k(108) || k(109);
    }
    return f;
  }

  /** Call once per frame: polls pads, turns edges into menu / pause actions. */
  poll(now: number): void {
    const f = this.readPads();
    const p = this.prevPad;
    const anyNew = (f.ok && !p.ok) || (f.back && !p.back) || (f.start && !p.start) || (f.left && !p.left) || (f.right && !p.right) || Math.abs(f.x) > 0.5;
    if (anyNew) { this.lastDevice = 'pad'; this.h.any(); }
    if (f.start && !p.start) { if (this.gameActive) this.h.pause(); else this.h.ok(); }
    if (!this.gameActive) {
      if (f.ok && !p.ok) this.h.ok();
      if (f.back && !p.back) this.h.back();
      const dir: NavDir | null = f.up ? 'up' : f.down ? 'down' : (f.left || f.x < -0.6) ? 'left' : (f.right || f.x > 0.6) ? 'right' : null;
      if (dir && dir !== this.repeatDir) { this.h.nav(dir); this.repeatDir = dir; this.repeatAt = now + 380; }
      else if (dir && now > this.repeatAt) { this.h.nav(dir); this.repeatAt = now + 150; }
      else if (!dir) this.repeatDir = null;
    } else {
      if (f.back && !p.back) this.h.pause();
      this.repeatDir = null;
    }
    this.prevPad = f;
  }

  reset(): void { this.keys.clear(); this.touchLeft = this.touchRight = false; }
}

/** Move focus to the nearest focusable element in a direction (works for any layout, RTL included). */
export function spatialNav(root: HTMLElement, dir: NavDir): void {
  const els = [...root.querySelectorAll<HTMLElement>('[data-nav]')].filter((e) => !e.hasAttribute('disabled') && e.offsetParent !== null);
  if (!els.length) return;
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !els.includes(cur)) { focusEl(els.find((e) => e.dataset.default !== undefined) ?? els[0]); return; }
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | null = null, bestScore = Infinity;
  for (const e of els) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect();
    const bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const dx = bx - ax, dy = by - ay;
    let main = 0, side = 0;
    if (dir === 'left') { main = -dx; side = Math.abs(dy); }
    if (dir === 'right') { main = dx; side = Math.abs(dy); }
    if (dir === 'up') { main = -dy; side = Math.abs(dx); }
    if (dir === 'down') { main = dy; side = Math.abs(dx); }
    if (main <= 2) continue;
    const score = main + side * 2.2;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  if (best) focusEl(best);
}

export function focusEl(e: HTMLElement | null | undefined): void {
  if (!e) return;
  e.focus({ preventScroll: false });
  e.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}
