import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/** Changes with the rules, the rooms and the messages, and with nothing else: what two devices must agree on to play together. */
function rulesVersion(): string {
  const files = ['src/engine/**/*.ts', 'src/deck/station/*.ts', 'src/web/core/{game,online,session,trystero,types}.ts', 'package.json'];
  const hash = createHash('sha256');
  for (const file of globSync(files).sort()) hash.update(file).update(readFileSync(file));
  return hash.digest('hex').slice(0, 12);
}

export default defineConfig({
  root: 'src/web',
  base: './',
  define: { RULES_VERSION: JSON.stringify(rulesVersion()) },
  // Room pictures stay files: inlined, the small ones would all load with the page.
  build: { outDir: '../../dist', emptyOutDir: true, assetsInlineLimit: 0 },
  worker: { format: 'es' },
});
