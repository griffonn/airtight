import { defineConfig } from 'vitest/config';

// Tests play whole games, and CI runners are slower than a desktop: the 5 s default is too short.
export default defineConfig({ test: { include: ['test/**/*.test.ts'], testTimeout: 30_000 } });
