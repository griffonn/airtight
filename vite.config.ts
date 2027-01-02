import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/web',
  base: './',
  // Room pictures stay files: inlined, the small ones would all load with the page.
  build: { outDir: '../../dist', emptyOutDir: true, assetsInlineLimit: 0 },
  worker: { format: 'es' },
});
