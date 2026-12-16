import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, signUp, type TestContext } from '../testing';

let ctx: TestContext;
beforeEach(async () => {
  ctx = await createTestApp();
});
afterEach(async () => {
  await ctx.close();
});

describe('GET /api/summary', () => {
  it('returns profit, hourly earnings, analytics and the tax plan', async () => {
    const request = await signUp(ctx.app);
    // Same fixture as packages/core gig/profit.test.ts
    const shifts = [
      {
        date: '2026-03-02',
        platform: 'doordash',
        minutes: 240,
        payCents: 6000,
        tipsCents: 4000,
        milesTenths: 600
      },
      {
        date: '2026-03-03',
        platform: 'ubereats',
        minutes: 180,
        payCents: 5000,
        tipsCents: 2500,
        milesTenths: 400
      },
      {
        date: '2026-03-04',
        platform: 'instacart',
        minutes: 120,
        payCents: 3000,
        tipsCents: 1500,
        milesTenths: 0
      }
    ];
    for (const s of shifts) await request('POST', '/api/shifts', s);
    await request('POST', '/api/expenses', {
      date: '2026-03-02',
      category: 'gas',
      amountCents: 3000
    });
    await request('POST', '/api/expenses', {
      date: '2026-03-03',
      category: 'phone',
      amountCents: 1000
    });
    await request('POST', '/api/expenses', {
      date: '2026-03-04',
      category: 'supplies',
      amountCents: 2500,
      platform: 'instacart'
    });
    await request('POST', '/api/trips', {
      date: '2026-03-05',
      milesTenths: 55,
      purpose: 'Bag'
    });

    const response = await request(
      'GET',
      '/api/summary?from=2026-03-02&to=2026-03-08&asOf=2026-03-08'
    );
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.profit).toMatchObject({
      grossCents: 22000,
      profitCents: 15500,
      mileageDeductionCents: 7649,
      grossPerHourCents: 2444,
      netPerHourCents: 1722
    });
    expect(body.mileageRate).toEqual({ year: 2026, tenthCentsPerMile: 725 });
    expect(body.weekly).toHaveLength(1);
    expect(body.expensesByCategory[0].category).toBe('gas');
    expect(body.tax.year).toBe(2026);
    expect(body.tax.ytdGrossCents).toBe(22000);
    expect(body.tax.plan.nextInstallment).toMatchObject({ due: '2026-04-15' });
  });

  it('measures income stability on full weeks only', async () => {
    const request = await signUp(ctx.app);
    // Four full weeks of $100, plus a tiny shift in a partial week at each edge.
    for (const date of [
      '2026-03-01',
      '2026-03-02',
      '2026-03-09',
      '2026-03-16',
      '2026-03-23',
      '2026-03-30'
    ]) {
      const partial = date === '2026-03-01' || date === '2026-03-30';
      await request('POST', '/api/shifts', {
        date,
        platform: 'doordash',
        minutes: 60,
        payCents: partial ? 500 : 10000
      });
    }
    const body = (
      await request(
        'GET',
        '/api/summary?from=2026-02-25&to=2026-04-01&asOf=2026-04-01'
      )
    ).json();
    expect(body.weekly).toHaveLength(6);
    expect(body.volatility).toMatchObject({
      weeks: 4,
      level: 'steady',
      worstWeekCents: 10000
    });
  });

  it('validates the range', async () => {
    const request = await signUp(ctx.app);
    expect(
      (await request('GET', '/api/summary?from=2026-03-08&to=2026-03-01'))
        .statusCode
    ).toBe(400);
    expect(
      (await request('GET', '/api/summary?from=2026-03-01')).statusCode
    ).toBe(400);
  });

  it('refuses ranges before any configured tax year', async () => {
    const request = await signUp(ctx.app);
    const response = await request(
      'GET',
      '/api/summary?from=2025-01-01&to=2025-01-31&asOf=2025-01-31'
    );
    expect(response.statusCode).toBe(422);
  });

  it('summarizes the seeded demo account', async () => {
    const demo = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/demo'
    });
    const cookie = demo.cookies.map((c) => `${c.name}=${c.value}`).join('; ');
    const response = await ctx.app.inject({
      url: '/api/summary?from=2026-01-01&to=2026-12-31',
      headers: { cookie }
    });
    const body = response.json();
    expect(
      body.profit.byPlatform.map((p: { platform: string }) => p.platform).sort()
    ).toEqual(['doordash', 'instacart', 'ubereats']);
    expect(body.profit.netPerHourCents).toBeGreaterThan(1000);
    expect(body.profit.netPerHourCents).toBeLessThan(4000);
  });
});
