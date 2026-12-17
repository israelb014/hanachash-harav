// Shell detection, saved data, vibration, fullscreen, the Android back button, updates.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';

declare const __APP_VERSION__: string;
export const VERSION: string = __APP_VERSION__;
export const REPO = 'israelb014/hanachash-harav';
export const APK_NAME = 'Hanachash-Harav.apk';
const KEY = 'hanachash-harav-progress';

export interface DesktopBridge {
  platform: string;
  openExternal(url: string): void;
  onUpdate(cb: (state: string, version: string) => void): void;
  installUpdate(): void;
  toggleFullscreen(): void;
  quit(): void;
}
declare global { interface Window { desktop?: DesktopBridge } }

export type PlatformKind = 'web' | 'android' | 'desktop';
export function platform(): PlatformKind {
  if (window.desktop) return 'desktop';
  if (Capacitor.getPlatform() === 'android') return 'android';
  return 'web';
}
export const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ---------- storage: localStorage, mirrored to Capacitor Preferences on Android ----------
export async function loadRaw(): Promise<string | null> {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (!raw && platform() === 'android') {
    try { raw = (await Preferences.get({ key: KEY })).value; } catch { /* ignore */ }
  }
  return raw;
}
export function saveRaw(raw: string): void {
  try { localStorage.setItem(KEY, raw); } catch { /* ignore */ }
  if (platform() === 'android') Preferences.set({ key: KEY, value: raw }).catch(() => undefined);
}

// ---------- vibration ----------
export function vibrate(ms: number): void {
  if (platform() === 'android') { Haptics.impact({ style: ms > 60 ? ImpactStyle.Heavy : ImpactStyle.Light }).catch(() => undefined); return; }
  try { navigator.vibrate?.(ms); } catch { /* ignore */ }
}

// ---------- fullscreen + landscape ----------
export function wantFullscreen(): void {
  if (platform() !== 'web') return;
  const d = document as Document & { webkitFullscreenElement?: Element };
  if (document.fullscreenElement || d.webkitFullscreenElement) return;
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : (el.webkitRequestFullscreen?.(), undefined);
  Promise.resolve(p).then(() => {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    o?.lock?.('landscape').catch(() => undefined);
  }).catch(() => undefined);
}

// ---------- back button (Android hardware / TV remote back) ----------
export function onBackButton(cb: () => void): void {
  if (platform() === 'android') App.addListener('backButton', () => cb()).catch(() => undefined);
}
export function exitApp(): void {
  if (platform() === 'android') App.exitApp().catch(() => undefined);
  else if (window.desktop) window.desktop.quit();
}

export function openExternal(url: string): void {
  if (window.desktop) { window.desktop.openExternal(url); return; }
  if (platform() === 'android') {
    // Capacitor hands navigations to other hosts to the system (browser / download manager)
    window.location.href = url;
    return;
  }
  window.open(url, '_blank', 'noopener');
}

export const cmpVersion = (a: string, b: string) => {
  const p = (v: string) => String(v).replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
  const x = p(a), y = p(b);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
};

export interface UpdateOffer { version: string; url: string; action: 'download' | 'restart' }
/** Calls back when an update is available (Android: newer GitHub release; desktop: downloaded by electron-updater). */
export function checkUpdates(cb: (u: UpdateOffer) => void): void {
  const p = platform();
  if (p === 'desktop') {
    window.desktop!.onUpdate((state, version) => { if (state === 'downloaded') cb({ version, url: '', action: 'restart' }); });
  } else if (p === 'android') {
    setTimeout(async () => {
      try {
        const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
        if (!r.ok) return;
        const j = await r.json();
        if (!j.tag_name || cmpVersion(j.tag_name, VERSION) <= 0) return;
        const apk = (j.assets ?? []).find((a: { name: string }) => a.name.endsWith('.apk'));
        const url = apk?.browser_download_url ?? `https://github.com/${REPO}/releases/latest/download/${APK_NAME}`;
        cb({ version: String(j.tag_name).replace(/^v/, ''), url, action: 'download' });
      } catch { /* offline */ }
    }, 2500);
  }
}
export function installDesktopUpdate(): void { window.desktop?.installUpdate(); }
