import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, signUp, type TestContext } from '../testing';

let ctx: TestContext;
beforeEach(async () => {
  ctx = await createTestApp();
});
afterEach(async () => {
  await ctx.close();
});

const shift = {
  date: '2026-03-02',
  platform: 'doordash',
  minutes: 240,
  payCents: 6000,
  tipsCents: 4000,
  milesTenths: 600
};

describe('shifts, expenses and trips', () => {
  it('creates, lists, updates and deletes a shift', async () => {
    const request = await signUp(ctx.app);
    const created = await request('POST', '/api/shifts', shift);
    expect(created.statusCode).toBe(201);
    const { item } = created.json();
    expect(item).toMatchObject(shift);
    expect(item).not.toHaveProperty('userId');

    const updated = await request('PUT', `/api/shifts/${item.id}`, {
      ...shift,
      tipsCents: 4500
    });
    expect(updated.json().item.tipsCents).toBe(4500);

    expect((await request('GET', '/api/shifts')).json().items).toHaveLength(1);
    expect((await request('DELETE', `/api/shifts/${item.id}`)).statusCode).toBe(
      204
    );
    expect((await request('GET', '/api/shifts')).json().items).toEqual([]);
  });

  it('filters by date range, newest first', async () => {
    const request = await signUp(ctx.app);
    for (const date of ['2026-03-01', '2026-03-15', '2026-04-02']) {
      await request('POST', '/api/shifts', { ...shift, date });
    }
    const march = await request(
      'GET',
      '/api/shifts?from=2026-03-01&to=2026-03-31'
    );
    expect(march.json().items.map((s: { date: string }) => s.date)).toEqual([
      '2026-03-15',
      '2026-03-01'
    ]);
  });

  it('lists the most recently added record first within a day', async () => {
    const request = await signUp(ctx.app);
    await request('POST', '/api/shifts', { ...shift, payCents: 1 });
    await request('POST', '/api/shifts', { ...shift, payCents: 2 });
    const items = (await request('GET', '/api/shifts')).json().items;
    expect(items.map((s: { payCents: number }) => s.payCents)).toEqual([2, 1]);
  });

  it('stores expenses with optional platform and trips', async () => {
    const request = await signUp(ctx.app);
    const expense = await request('POST', '/api/expenses', {
      date: '2026-03-02',
      category: 'supplies',
      amountCents: 3899,
      platform: 'instacart',
      note: 'Bags'
    });
    expect(expense.json().item).toMatchObject({
      category: 'supplies',
      platform: 'instacart'
    });
    const shared = await request('POST', '/api/expenses', {
      date: '2026-03-02',
      category: 'gas',
      amountCents: 5200
    });
    expect(shared.json().item.platform).toBeNull();
    const trip = await request('POST', '/api/trips', {
      date: '2026-03-05',
      milesTenths: 55,
      purpose: 'Supply run'
    });
    expect(trip.statusCode).toBe(201);
  });

  it.each([
    ['an impossible date', { ...shift, date: '2026-02-30' }, 'date'],
    ['an unknown platform', { ...shift, platform: 'myspace' }, 'platform'],
    ['zero minutes', { ...shift, minutes: 0 }, 'minutes'],
    ['fractional cents', { ...shift, payCents: 10.5 }, 'payCents'],
    ['negative tips', { ...shift, tipsCents: -1 }, 'tipsCents']
  ])('rejects %s', async (_label, payload, path) => {
    const request = await signUp(ctx.app);
    const response = await request('POST', '/api/shifts', payload);
    expect(response.statusCode).toBe(400);
    expect(
      response.json().issues.map((i: { path: string }) => i.path)
    ).toContain(path);
  });

  it('rejects malformed ids', async () => {
    const request = await signUp(ctx.app);
    expect((await request('DELETE', '/api/shifts/not-a-uuid')).statusCode).toBe(
      400
    );
  });
});

describe('data isolation between users', () => {
  it("never exposes or changes another user's records", async () => {
    const maria = await signUp(ctx.app, 'maria@example.com');
    const jordan = await signUp(ctx.app, 'jordan@example.com');
    const { item } = (await maria('POST', '/api/shifts', shift)).json();

    expect((await jordan('GET', '/api/shifts')).json().items).toEqual([]);
    expect(
      (await jordan('PUT', `/api/shifts/${item.id}`, { ...shift, payCents: 1 }))
        .statusCode
    ).toBe(404);
    expect((await jordan('DELETE', `/api/shifts/${item.id}`)).statusCode).toBe(
      404
    );

    const mine = (await maria('GET', '/api/shifts')).json().items;
    expect(mine).toHaveLength(1);
    expect(mine[0].payCents).toBe(6000);
  });
});
