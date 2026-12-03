import { defineConfig } from 'vite';

// Die Seite liegt in src/web; im Entwicklungsbetrieb reicht Vite die Schnittstelle an den Server durch.
export default defineConfig({
  root: 'src/web',
  // Ohne festen Pfad: die Seite läuft so auch in einem Unterordner einer anderen Website.
  base: './',
  build: { outDir: '../../dist/web', emptyOutDir: true, target: 'es2023' },
  server: { port: 5180, strictPort: true, proxy: { '/v1': 'http://127.0.0.1:4180' } },
});
