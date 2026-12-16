// Bundles the API (and @gigflow/core) into one ESM file for production.
// Dependencies stay external and are installed with `npm ci --omit=dev`.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';

const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
);
const external = Object.keys(pkg.dependencies).filter(
  (name) => name !== '@gigflow/core'
);

await build({
  entryPoints: ['src/server.ts'],
  outfile: 'dist/server.mjs',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  external: [...external, 'papaparse'],
  logLevel: 'info'
});
