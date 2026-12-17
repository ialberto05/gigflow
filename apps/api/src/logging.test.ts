import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createTestApp, sessionCookie } from './testing';

describe('structured logging', () => {
  it('writes JSON request logs without passwords or session tokens', async () => {
    const lines: string[] = [];
    const logStream = new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(...chunk.toString().trim().split('\n'));
        done();
      }
    });
    const ctx = await createTestApp({ logLevel: 'info' }, { logStream });
    try {
      const password = 'correct horse battery';
      const signup = await ctx.app.inject({
        method: 'POST',
        url: '/api/auth/signup',
        payload: { email: 'maria@example.com', password }
      });
      const cookie = sessionCookie(signup);
      const me = await ctx.app.inject({
        url: '/api/auth/me',
        headers: { cookie }
      });
      expect(me.headers['x-request-id']).toBeTruthy();

      const logs = lines.map((l) => JSON.parse(l) as Record<string, unknown>);
      expect(logs.some((l) => l.msg === 'request completed')).toBe(true);
      expect(
        logs.every((l) => typeof l.reqId === 'string' || l.reqId === undefined)
      ).toBe(true);
      const text = lines.join('\n');
      expect(text).not.toContain(password);
      expect(text).not.toContain(cookie.split('=')[1]);
    } finally {
      await ctx.close();
    }
  });
});
