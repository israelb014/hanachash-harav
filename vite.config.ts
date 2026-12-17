import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8'));

export default defineConfig(({ mode }) => {
  const define = { __APP_VERSION__: JSON.stringify(pkg.version) };
  if (mode === 'app') {
    // Electron + Capacitor: only the game, relative paths
    return {
      base: './', define,
      build: { outDir: 'dist-app', emptyOutDir: true, target: 'es2020', chunkSizeWarningLimit: 1500, rollupOptions: { input: { index: resolve(__dirname, 'index.html') } } },
    };
  }
  return {
    base: '/hanachash-harav/', define,
    server: { port: 4352, host: true }, preview: { port: 4352 },
    build: {
      outDir: 'dist', target: 'es2020', chunkSizeWarningLimit: 1500,
      rollupOptions: { input: { index: resolve(__dirname, 'index.html'), download: resolve(__dirname, 'download.html'), play: resolve(__dirname, 'play/index.html') } },
    },
  };
});
