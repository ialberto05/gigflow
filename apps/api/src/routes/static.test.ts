import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliCompressSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestContext } from '../testing';

let ctx: TestContext;
beforeAll(async () => {
  const dist = await mkdtemp(join(tmpdir(), 'gigflow-web-'));
  await mkdir(join(dist, 'assets'));
  const js = 'console.log("hello");'.repeat(100);
  await writeFile(
    join(dist, 'index.html'),
    '<!doctype html><div id="root"></div>'
  );
  await writeFile(join(dist, 'assets', 'app-abc123.js'), js);
  await writeFile(
    join(dist, 'assets', 'app-abc123.js.br'),
    brotliCompressSync(js)
  );
  ctx = await createTestApp({ webDist: dist });
});
afterAll(async () => {
  await ctx.close();
});

describe('serving the web app', () => {
  it('sends pre-compressed, long-cached hashed assets', async () => {
    const response = await ctx.app.inject({
      url: '/assets/app-abc123.js',
      headers: { 'accept-encoding': 'br, gzip' }
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-encoding']).toBe('br');
    expect(response.headers['cache-control']).toBe(
      'public, max-age=31536000, immutable'
    );
  });

  it('serves the app shell for client routes, never cached', async () => {
    const response = await ctx.app.inject({ url: '/shifts?range=30d' });
    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('<div id="root">');
    expect(response.headers['cache-control']).toBe('no-cache');
  });

  it('returns 404 for missing files and unknown API routes', async () => {
    expect((await ctx.app.inject({ url: '/missing.js' })).statusCode).toBe(404);
    expect((await ctx.app.inject({ url: '/api/nope' })).statusCode).toBe(404);
  });
});
