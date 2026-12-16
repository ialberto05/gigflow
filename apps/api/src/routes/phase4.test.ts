import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, signUp, type TestContext } from '../testing';

let ctx: TestContext;
beforeEach(async () => {
  ctx = await createTestApp();
});
afterEach(async () => {
  await ctx.close();
});

const base = {
  platform: 'doordash',
  minutes: 240,
  payCents: 4000,
  tipsCents: 3000,
  milesTenths: 400
};

describe('engaged time on shifts', () => {
  it('stores optional engaged time and miles', async () => {
    const request = await signUp(ctx.app);
    const withEngaged = await request('POST', '/api/shifts', {
      ...base,
      date: '2026-03-02',
      engagedMinutes: 120,
      engagedMilesTenths: 200
    });
    expect(withEngaged.json().item).toMatchObject({
      engagedMinutes: 120,
      engagedMilesTenths: 200
    });
    const without = await request('POST', '/api/shifts', {
      ...base,
      date: '2026-03-03'
    });
    expect(without.json().item).toMatchObject({
      engagedMinutes: null,
      engagedMilesTenths: null
    });
  });

  it('rejects engaged time longer than the shift', async () => {
    const request = await signUp(ctx.app);
    const response = await request('POST', '/api/shifts', {
      ...base,
      date: '2026-03-02',
      engagedMinutes: 241
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().issues[0]).toMatchObject({ path: 'engagedMinutes' });
  });
});

describe('local minimum wage', () => {
  it('can be set, must be at least the state minimum, and can be cleared', async () => {
    const request = await signUp(ctx.app);
    expect(
      (await request('PUT', '/api/profile', { localMinWageCents: 1787 })).json()
        .user.localMinWageCents
    ).toBe(1787);
    expect((await request('GET', '/api/auth/me')).json().user).toMatchObject({
      localMinWageCents: 1787,
      filingStatus: 'single'
    });
    expect(
      (await request('PUT', '/api/profile', { localMinWageCents: 1500 }))
        .statusCode
    ).toBe(400);
    expect(
      (await request('PUT', '/api/profile', { localMinWageCents: null })).json()
        .user.localMinWageCents
    ).toBeNull();
    expect((await request('PUT', '/api/profile', {})).statusCode).toBe(400);
  });
});

describe('summary: Prop 22 and paycheck', () => {
  it('flags a week where pay without tips was below the Prop 22 floor', async () => {
    const request = await signUp(ctx.app);
    // Same numbers as packages/core prop22.test.ts: floor $84.12, pay $70 -> short $14.12
    await request('POST', '/api/shifts', {
      ...base,
      date: '2026-03-02',
      payCents: 4000,
      engagedMinutes: 120,
      engagedMilesTenths: 200
    });
    await request('POST', '/api/shifts', {
      ...base,
      date: '2026-03-04',
      payCents: 3000,
      engagedMinutes: 90,
      engagedMilesTenths: 155
    });
    await request('POST', '/api/shifts', { ...base, date: '2026-03-05' }); // no engaged time
    const body = (
      await request(
        'GET',
        '/api/summary?from=2026-03-01&to=2026-03-31&asOf=2026-03-31'
      )
    ).json();
    expect(body.prop22).toMatchObject({
      totalShortfallCents: 1412,
      uncheckedShifts: 1
    });
    expect(body.prop22.shortfalls[0]).toMatchObject({
      platform: 'doordash',
      weekStart: '2026-03-02',
      floorCents: 8412
    });

    await request('PUT', '/api/profile', { localMinWageCents: 1787 });
    const local = (
      await request(
        'GET',
        '/api/summary?from=2026-03-01&to=2026-03-31&asOf=2026-03-31'
      )
    ).json();
    expect(local.prop22.shortfalls[0]).toMatchObject({
      floorCents: 8819,
      minimumWageCents: 1787
    });
  });

  it('suggests a steady paycheck from the 12 full weeks before today', async () => {
    const demo = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/demo'
    });
    const cookie = demo.cookies.map((c) => `${c.name}=${c.value}`).join('; ');
    const body = (
      await ctx.app.inject({
        url: '/api/summary?from=2026-01-01&to=2026-12-31',
        headers: { cookie }
      })
    ).json();
    expect(body.paycheck.weeks).toBe(12);
    expect(body.paycheck.weeklyPaycheckCents).toBeGreaterThan(0);
    expect(body.paycheck.weeklyPaycheckCents % 500).toBe(0);
    expect(body.paycheck.weeklyPaycheckCents).toBeLessThanOrEqual(
      body.paycheck.averageSpendableCents
    );
    expect(body.paycheck.bufferCents).toBeGreaterThanOrEqual(0);
  });
});

describe('CSV import', () => {
  const csv =
    'date,platform,minutes,pay,tips,miles\n2026-03-02,doordash,60,12.50,4,10.2\n2026-03-03,lyft,90,30,,25\n';

  it('imports valid rows for the signed-in user only', async () => {
    const maria = await signUp(ctx.app);
    const jordan = await signUp(ctx.app, 'jordan@example.com');
    const response = await maria('POST', '/api/import/shifts', { csv });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ imported: 2 });
    const items = (await maria('GET', '/api/shifts')).json().items;
    expect(items.map((s: { payCents: number }) => s.payCents).sort()).toEqual([
      1250, 3000
    ]);
    expect((await jordan('GET', '/api/shifts')).json().items).toEqual([]);
  });

  it('saves nothing when any row is invalid and lists the errors', async () => {
    const request = await signUp(ctx.app);
    const response = await request('POST', '/api/import/shifts', {
      csv: csv + '2026-13-01,doordash,60,5,,\n'
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: 'import_errors',
      errors: [{ line: 4 }]
    });
    expect((await request('GET', '/api/shifts')).json().items).toEqual([]);
  });

  it('round-trips an export', async () => {
    const request = await signUp(ctx.app);
    await request('POST', '/api/expenses', {
      date: '2026-03-02',
      category: 'supplies',
      amountCents: 3899,
      platform: 'instacart',
      note: '=SUM(A1)'
    });
    const exported = (await request('GET', '/api/export/expenses')).body;
    const other = await signUp(ctx.app, 'second@example.com');
    expect(
      (await other('POST', '/api/import/expenses', { csv: exported })).json()
    ).toEqual({ imported: 1 });
    expect((await other('GET', '/api/expenses')).json().items[0]).toMatchObject(
      {
        category: 'supplies',
        amountCents: 3899,
        platform: 'instacart',
        note: '=SUM(A1)'
      }
    );
  });

  it('requires sign-in and a known kind', async () => {
    expect(
      (
        await ctx.app.inject({
          method: 'POST',
          url: '/api/import/shifts',
          payload: { csv }
        })
      ).statusCode
    ).toBe(401);
    const request = await signUp(ctx.app);
    expect(
      (await request('POST', '/api/import/users', { csv })).statusCode
    ).toBe(400);
  });
});
