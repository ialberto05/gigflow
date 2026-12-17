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

const signup = (payload: object) =>
  ctx.app.inject({ method: 'POST', url: '/api/auth/signup', payload });
const login = (payload: object) =>
  ctx.app.inject({ method: 'POST', url: '/api/auth/login', payload });

describe('sign up and sign in', () => {
  it('creates an account and starts a secure session', async () => {
    const response = await signup({
      email: '  Maria@Example.COM ',
      password: 'correct horse battery'
    });
    expect(response.statusCode).toBe(201);
    expect(response.json().user).toMatchObject({
      email: 'maria@example.com',
      filingStatus: 'single'
    });

    const cookie = response.cookies.find((c) => c.name === 'gigflow_session');
    expect(cookie).toMatchObject({
      httpOnly: true,
      sameSite: 'Lax',
      path: '/'
    });

    const me = await ctx.app.inject({
      url: '/api/auth/me',
      headers: { cookie: sessionCookie(response) }
    });
    expect(me.json().user.email).toBe('maria@example.com');
  });

  it('stores only a hash of the password and of the session token', async () => {
    const response = await signup({
      email: 'a@example.com',
      password: 'correct horse battery'
    });
    const [user] = await ctx.database.db.select().from(users);
    expect(user!.passwordHash).toMatch(/^scrypt\$/);
    expect(user!.passwordHash).not.toContain('correct horse');
    const token = response.cookies[0]!.value;
    const rows = await ctx.database.db.select().from(sessions);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.tokenHash).not.toBe(token);
    expect(rows[0]!.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('rejects duplicate emails, weak passwords and invalid emails', async () => {
    await signup({ email: 'a@example.com', password: 'correct horse battery' });
    expect(
      (await signup({ email: 'A@example.com', password: 'another long one' }))
        .statusCode
    ).toBe(409);
    const weak = await signup({ email: 'b@example.com', password: 'short' });
    expect(weak.statusCode).toBe(400);
    expect(weak.json().issues[0]).toMatchObject({ path: 'password' });
    expect(
      (
        await signup({
          email: 'not-an-email',
          password: 'correct horse battery'
        })
      ).statusCode
    ).toBe(400);
  });

  it('signs in with the right password and gives the same error otherwise', async () => {
    await signup({ email: 'a@example.com', password: 'correct horse battery' });
    expect(
      (
        await login({
          email: 'a@example.com',
          password: 'correct horse battery'
        })
      ).statusCode
    ).toBe(200);
    const wrong = await login({
      email: 'a@example.com',
      password: 'wrong password!'
    });
    const unknown = await login({
      email: 'nobody@example.com',
      password: 'wrong password!'
    });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json()).toEqual(unknown.json()); // no account enumeration
  });

  it('ends the session on logout', async () => {
    const response = await signup({
      email: 'a@example.com',
      password: 'correct horse battery'
    });
    const cookie = sessionCookie(response);
    const out = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie }
    });
    expect(out.statusCode).toBe(204);
    const me = await ctx.app.inject({
      url: '/api/auth/me',
      headers: { cookie }
    });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toEqual({ user: null });
  });
});

describe('request security', () => {
  it('requires a session for protected routes', async () => {
    expect((await ctx.app.inject({ url: '/api/shifts' })).statusCode).toBe(401);
    const forged = { cookie: 'gigflow_session=forged' };
    expect(
      (await ctx.app.inject({ url: '/api/summary', headers: forged }))
        .statusCode
    ).toBe(401);
    // The session check reports "signed out" for a forged cookie.
    expect(
      (await ctx.app.inject({ url: '/api/auth/me', headers: forged })).json()
    ).toEqual({ user: null });
  });

  it('rejects state-changing requests from another origin', async () => {
    const request = await signUp(ctx.app);
    const evil = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { origin: 'https://evil.example', host: 'gigflow.app' }
    });
    expect(evil.statusCode).toBe(403);
    expect((await request('GET', '/api/auth/me')).statusCode).toBe(200);
  });

  it('sends security headers', async () => {
    const response = await ctx.app.inject({ url: '/api/health' });
    expect(response.headers['content-security-policy']).toContain(
      "default-src 'self'"
    );
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('never forces HTTPS on a plain-HTTP origin (Safari blank page)', async () => {
    const response = await ctx.app.inject({ url: '/api/health' });
    expect(response.headers['content-security-policy']).not.toContain(
      'upgrade-insecure-requests'
    );
    expect(response.headers['strict-transport-security']).toBeUndefined();
  });

  it('sends HSTS when served over HTTPS behind a trusted proxy', async () => {
    const proxied = await createTestApp({ trustProxy: true });
    try {
      const response = await proxied.app.inject({
        url: '/api/health',
        headers: { 'x-forwarded-proto': 'https' }
      });
      expect(response.headers['strict-transport-security']).toBe(
        'max-age=31536000; includeSubDomains'
      );
    } finally {
      await proxied.close();
    }
  });

  it('rate-limits login attempts', async () => {
    const attempts = [];
    for (let i = 0; i < 11; i++)
      attempts.push(
        await login({ email: 'x@example.com', password: 'wrong password!' })
      );
    expect(attempts.at(-1)!.statusCode).toBe(429);
  });
});

describe('profile and demo', () => {
  it('updates the filing status', async () => {
    const request = await signUp(ctx.app);
    const response = await request('PUT', '/api/profile', {
      filingStatus: 'married_joint'
    });
    expect(response.json().user.filingStatus).toBe('married_joint');
    expect(
      (await request('GET', '/api/auth/me')).json().user.filingStatus
    ).toBe('married_joint');
    expect(
      (await request('PUT', '/api/profile', { filingStatus: 'other' }))
        .statusCode
    ).toBe(400);
  });

  it('creates a seeded demo account that cannot be used with a password', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/demo'
    });
    expect(response.statusCode).toBe(201);
    const { user } = response.json();
    expect(user.isDemo).toBe(true);
    const seeded = await ctx.database.db
      .select()
      .from(shifts)
      .where(eq(shifts.userId, user.id));
    expect(seeded.length).toBeGreaterThan(30);
    expect(
      (await login({ email: user.email, password: 'disabled' })).statusCode
    ).toBe(401);
  });

  it('can be disabled', async () => {
    const off = await createTestApp({ demoEnabled: false });
    expect(
      (await off.app.inject({ method: 'POST', url: '/api/auth/demo' }))
        .statusCode
    ).toBe(404);
    await off.close();
  });
});
