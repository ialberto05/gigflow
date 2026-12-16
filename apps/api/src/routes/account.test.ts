import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sessions, shifts, users } from '../db/schema';
import {
  createTestApp,
  sessionCookie,
  signUp,
  type TestContext
} from '../testing';

let ctx: TestContext;
beforeEach(async () => {
  ctx = await createTestApp();
});
afterEach(async () => {
  await ctx.close();
});

const PASSWORD = 'correct horse battery';
const login = (password: string, email = 'maria@example.com') =>
  ctx.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email, password }
  });

describe('change password', () => {
  it('requires the current password, then signs out every other session', async () => {
    const first = await signUp(ctx.app);
    const second = sessionCookie(await login(PASSWORD)); // another device

    const wrong = await first('POST', '/api/account/password', {
      currentPassword: 'not my password',
      newPassword: 'a brand new passphrase'
    });
    expect(wrong.statusCode).toBe(403);

    const changed = await first('POST', '/api/account/password', {
      currentPassword: PASSWORD,
      newPassword: 'a brand new passphrase'
    });
    expect(changed.statusCode).toBe(200);
    const fresh = sessionCookie(changed);

    expect(
      (
        await ctx.app.inject({
          url: '/api/auth/me',
          headers: { cookie: second }
        })
      ).statusCode
    ).toBe(401);
    expect((await first('GET', '/api/auth/me')).statusCode).toBe(401); // old cookie rotated out
    expect(
      (
        await ctx.app.inject({
          url: '/api/auth/me',
          headers: { cookie: fresh }
        })
      ).statusCode
    ).toBe(200);
    expect((await login(PASSWORD)).statusCode).toBe(401);
    expect((await login('a brand new passphrase')).statusCode).toBe(200);
  });

  it('enforces the password rules on the new password', async () => {
    const request = await signUp(ctx.app);
    const response = await request('POST', '/api/account/password', {
      currentPassword: PASSWORD,
      newPassword: 'short'
    });
    expect(response.statusCode).toBe(400);
  });
});

describe('sign out everywhere', () => {
  it('ends all sessions of the user only', async () => {
    const maria = await signUp(ctx.app);
    const other = sessionCookie(await login(PASSWORD));
    const jordan = await signUp(ctx.app, 'jordan@example.com');
    expect((await maria('POST', '/api/auth/logout-all')).statusCode).toBe(204);
    expect(
      (
        await ctx.app.inject({
          url: '/api/auth/me',
          headers: { cookie: other }
        })
      ).statusCode
    ).toBe(401);
    expect((await jordan('GET', '/api/auth/me')).statusCode).toBe(200);
  });
});

describe('delete account', () => {
  it('requires the password and removes the user with all their data', async () => {
    const request = await signUp(ctx.app);
    await request('POST', '/api/shifts', {
      date: '2026-03-02',
      platform: 'doordash',
      minutes: 60,
      payCents: 1000
    });
    expect(
      (await request('DELETE', '/api/account', { password: 'wrong password!' }))
        .statusCode
    ).toBe(403);
    expect(
      (await request('DELETE', '/api/account', { password: PASSWORD }))
        .statusCode
    ).toBe(204);
    const db = ctx.database.db;
    expect(
      await db.select().from(users).where(eq(users.email, 'maria@example.com'))
    ).toEqual([]);
    expect(await db.select().from(shifts)).toEqual([]);
    expect(await db.select().from(sessions)).toEqual([]);
  });

  it('lets a demo account be deleted without a password', async () => {
    const demo = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/demo'
    });
    const cookie = sessionCookie(demo);
    const response = await ctx.app.inject({
      method: 'DELETE',
      url: '/api/account',
      headers: { cookie }
    });
    expect(response.statusCode).toBe(204);
    expect(await ctx.database.db.select().from(shifts)).toEqual([]);
  });
});

describe('failed sign-in throttle per account', () => {
  it('locks one account after 10 failures, whatever the IP, without affecting others', async () => {
    await signUp(ctx.app);
    await signUp(ctx.app, 'jordan@example.com');
    for (let i = 0; i < 10; i++) {
      // Different client IPs, so the per-IP rate limit does not trigger.
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'maria@example.com', password: 'wrong password!' },
        remoteAddress: `10.0.0.${i}`
      });
      expect(response.statusCode).toBe(401);
    }
    const locked = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'maria@example.com', password: PASSWORD },
      remoteAddress: '10.0.1.1'
    });
    expect(locked.statusCode).toBe(429);
    expect(Number(locked.headers['retry-after'])).toBeGreaterThan(0);
    const other = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'jordan@example.com', password: PASSWORD },
      remoteAddress: '10.0.1.2'
    });
    expect(other.statusCode).toBe(200);
  });
});

describe('export', () => {
  it('downloads the user own records as CSV', async () => {
    const maria = await signUp(ctx.app);
    const jordan = await signUp(ctx.app, 'jordan@example.com');
    await maria('POST', '/api/shifts', {
      date: '2026-03-02',
      platform: 'ubereats',
      minutes: 225,
      payCents: 106240,
      tipsCents: 3810,
      milesTenths: 542
    });
    await jordan('POST', '/api/shifts', {
      date: '2026-03-03',
      platform: 'lyft',
      minutes: 60,
      payCents: 999
    });
    const response = await maria('GET', '/api/export/shifts');
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/csv');
    expect(response.headers['content-disposition']).toMatch(
      /^attachment; filename="gigflow-shifts-\d{4}-\d{2}-\d{2}\.csv"$/
    );
    expect(response.body).toBe(
      'date,platform,minutes,pay,tips,miles\r\n2026-03-02,ubereats,225,1062.40,38.10,54.2\r\n'
    );
    expect((await maria('GET', '/api/export/passwords')).statusCode).toBe(400);
  });
});
