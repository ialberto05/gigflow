import { defineConfig } from 'vitest/config';

// Runs every workspace's tests in one command; each project has its own config.
export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**', 'apps/*/src/**'],
      exclude: ['**/*.test.*', '**/index.ts', '**/main.tsx']
    }
  }
});
