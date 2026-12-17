import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
/** Real Chrome. Headed on a display when one exists (headless missed real-Chrome rAF / WebGL bugs before). */
export async function launch({ headed = !!process.env.DISPLAY, extra = [] } = {}) {
  const args = ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...extra];
  if (!headed) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
  // headed on a machine whose monitor sleeps (DPMS off): GPU vsync never arrives and rAF drops to ~2/s.
  // Without vsync Chrome still paces frames at 60 Hz with its own timer.
  else args.push('--disable-gpu-vsync');
  const opts = { headless: !headed, args };
  if (existsSync('/usr/bin/google-chrome')) return chromium.launch({ ...opts, executablePath: '/usr/bin/google-chrome' });
  return chromium.launch({ ...opts, channel: 'chrome' });
}
