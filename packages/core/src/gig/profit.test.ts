import { describe, expect, it } from 'vitest';
import { allocate, mileageDeduction, perHour, summarizeProfit } from './profit';
import { formatMiles, parseMiles, type GigRecords } from './records';

const WEEK = { start: '2026-03-02', end: '2026-03-08' };
const RATE_2026 = 725; // 72.5¢ per mile

const records: GigRecords = {
  shifts: [
    {
      id: 's1',
      date: '2026-03-02',
      platform: 'doordash',
      minutes: 240,
      payCents: 6000,
      tipsCents: 4000,
      milesTenths: 600
    },
    {
      id: 's2',
      date: '2026-03-03',
      platform: 'ubereats',
      minutes: 180,
      payCents: 5000,
      tipsCents: 2500,
      milesTenths: 400
    },
    {
      id: 's3',
      date: '2026-03-04',
      platform: 'instacart',
      minutes: 120,
      payCents: 3000,
      tipsCents: 1500,
      milesTenths: 0
    },
    {
      id: 's4',
      date: '2026-03-09',
      platform: 'doordash',
      minutes: 60,
      payCents: 9999,
      tipsCents: 0,
      milesTenths: 99
    } // next week
  ],
  expenses: [
    { id: 'e1', date: '2026-03-02', category: 'gas', amountCents: 3000 },
    { id: 'e2', date: '2026-03-03', category: 'phone', amountCents: 1000 },
    {
      id: 'e3',
      date: '2026-03-04',
      category: 'supplies',
      amountCents: 2500,
      platform: 'instacart'
    }
  ],
  trips: [
    {
      id: 't1',
      date: '2026-03-05',
      milesTenths: 55,
      purpose: 'Bought insulated bag'
    }
  ]
};

describe('records helpers', () => {
  it('parses and formats miles in exact tenths', () => {
    expect(parseMiles('12.4')).toBe(124);
    expect(parseMiles('7')).toBe(70);
    expect(() => parseMiles('1.25')).toThrow('at most one decimal');
    expect(() => parseMiles('-3')).toThrow();
    expect(formatMiles(1234)).toBe('123.4');
  });
});

describe('summarizeProfit', () => {
  const summary = summarizeProfit(records, {
    range: WEEK,
    mileageRateTenthCents: RATE_2026
  });

  it('totals earnings, time and miles inside the range only', () => {
    expect(summary.shifts).toBe(3);
    expect(summary.grossCents).toBe(22000);
    expect(summary.tipsCents).toBe(8000);
    expect(summary.minutes).toBe(540);
    expect(summary.milesTenths).toBe(1055); // 100 shift miles + 5.5 trip miles
  });

  it('computes cash profit and taxable profit differently', () => {
    expect(summary.expensesCents).toBe(6500);
    expect(summary.profitCents).toBe(15500); // 220.00 - 65.00
    // 105.5 mi × 72.5¢ = $76.4875 -> $76.49; gas is covered by the mileage rate
    expect(summary.mileageDeductionCents).toBe(7649);
    expect(summary.vehicleExpensesCents).toBe(3000);
    expect(summary.taxableProfitCents).toBe(22000 - 7649 - 3500);
  });

  it('computes actual hourly earnings', () => {
    expect(summary.grossPerHourCents).toBe(2444); // $220 / 9h = $24.44
    expect(summary.netPerHourCents).toBe(1722); // $155 / 9h = $17.22
  });

  it('breaks down by platform, allocating shared expenses by miles', () => {
    const byId = Object.fromEntries(
      summary.byPlatform.map((p) => [p.platform, p])
    );
    // Shared = gas 30 + phone 10 = $40, split 60:40 by DoorDash/Uber Eats miles; Instacart drove 0 mi.
    expect(byId.doordash).toMatchObject({
      grossCents: 10000,
      sharedExpensesCents: 2400,
      profitCents: 7600,
      netPerHourCents: 1900
    });
    expect(byId.ubereats).toMatchObject({
      grossCents: 7500,
      sharedExpensesCents: 1600,
      profitCents: 5900
    });
    expect(byId.instacart).toMatchObject({
      directExpensesCents: 2500,
      sharedExpensesCents: 0,
      profitCents: 2000,
      netPerHourCents: 1000
    });
    expect(summary.byPlatform.map((p) => p.platform)).toEqual([
      'doordash',
      'ubereats',
      'instacart'
    ]);
    const platformProfit = summary.byPlatform.reduce(
      (sum, p) => sum + p.profitCents,
      0
    );
    expect(platformProfit).toBe(summary.profitCents); // nothing lost or double counted
  });

  it('handles an empty range', () => {
    const empty = summarizeProfit(records, {
      range: { start: '2025-01-01', end: '2025-01-07' },
      mileageRateTenthCents: RATE_2026
    });
    expect(empty).toMatchObject({
      grossCents: 0,
      grossPerHourCents: null,
      netPerMileCents: null,
      byPlatform: []
    });
  });
});

describe('helpers', () => {
  it('rounds the mileage deduction once', () => {
    expect(mileageDeduction(10, 725)).toBe(73); // 1 mile -> 72.5¢ -> 73¢
    expect(mileageDeduction(1000, 725)).toBe(7250);
  });

  it('returns null hourly rates when no time was logged', () => {
    expect(perHour(1000, 0)).toBeNull();
    expect(perHour(1000, 30)).toBe(2000);
  });

  it('allocates cents exactly with the largest-remainder method', () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(1000, [3, 1])).toEqual([750, 250]);
    expect(allocate(5, [0, 0])).toEqual([3, 2]);
    expect(allocate(7, [])).toEqual([]);
    const parts = allocate(9999, [17, 23, 61]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(9999);
  });
});
