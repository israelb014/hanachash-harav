// Download page: buttons point at the latest GitHub release assets (resolved at runtime, with fixed-name fallbacks).
import '@fontsource/heebo/400.css';
import '@fontsource/heebo/800.css';
import '@fontsource/heebo/900.css';
import './download.css';

const REPO = 'israelb014/hanachash-harav';
interface Asset { name: string; browser_download_url: string; size: number }

async function resolveLinks(): Promise<void> {
  const ver = document.getElementById('ver')!;
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json() as { tag_name: string; assets: Asset[] };
    const find = (want: string, ext: string) => j.assets.find((a) => a.name === want) ?? j.assets.find((a) => a.name.toLowerCase().endsWith(ext));
    for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-asset]')) {
      const want = a.dataset.asset!;
      const hit = find(want, want.slice(want.lastIndexOf('.')).toLowerCase());
      if (hit) {
        a.href = hit.browser_download_url;
        a.dataset.resolved = '1';
        const mb = (hit.size / 1048576).toFixed(0);
        a.querySelector('small')!.textContent += ` · ${mb} MB`;
      }
    }
    ver.textContent = `גרסה ${j.tag_name.replace(/^v/, '')}`;
  } catch {
    ver.textContent = 'הקישורים מובילים לגרסה האחרונה';
  }
  document.body.dataset.ready = '1';
}
resolveLinks();
