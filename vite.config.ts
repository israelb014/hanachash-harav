import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// *.glb?inline -> data URL, so GLTFLoader never fetches file:// URLs (Electron) or needs a server.
const glbInline = {
  name: 'glb-inline',
  enforce: 'pre' as const,
  resolveId(id: string, importer?: string) {
    if (id.endsWith('.glb?inline') && importer) return resolve(dirname(importer), id);
    return null;
  },
  load(id: string) {
    if (!id.endsWith('.glb?inline')) return null;
    return `export default "data:model/gltf-binary;base64,${readFileSync(id.slice(0, -'?inline'.length)).toString('base64')}";`;
  },
};

const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8'));

export default defineConfig(({ mode }) => {
  const define = { __APP_VERSION__: JSON.stringify(pkg.version) };
  if (mode === 'app') {
    // Electron + Capacitor: only the game, relative paths
    return {
      base: './', define, plugins: [glbInline],
      build: { outDir: 'dist-app', emptyOutDir: true, target: 'es2020', chunkSizeWarningLimit: 1500, rollupOptions: { input: { index: resolve(__dirname, 'index.html') } } },
    };
  }
  return {
    base: '/hanachash-harav/', define, plugins: [glbInline],
    server: { port: 4352, host: true }, preview: { port: 4352 },
    build: {
      outDir: 'dist', target: 'es2020', chunkSizeWarningLimit: 1500,
      rollupOptions: { input: { index: resolve(__dirname, 'index.html'), download: resolve(__dirname, 'download.html'), play: resolve(__dirname, 'play/index.html') } },
    },
  };
});
