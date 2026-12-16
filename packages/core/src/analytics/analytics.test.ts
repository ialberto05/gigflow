import { describe, expect, it } from 'vitest';
import type { GigRecords, Shift } from '../gig/records';
import {
  expensesByCategory,
  incomeVolatility,
  weekStart,
  weekdayPerformance,
  weeklySeries
} from './analytics';

const shift = (date: string, payCents: number, minutes = 60): Shift => ({
  id: date,
  date,
  platform: 'doordash',
  minutes,
  payCents,
  tipsCents: 0,
  milesTenths: 0
});

describe('weekStart', () => {
  it('returns the Monday of the week', () => {
    expect(weekStart('2026-03-02')).toBe('2026-03-02'); // Monday
    expect(weekStart('2026-03-08')).toBe('2026-03-02'); // Sunday
    expect(weekStart('2026-01-01')).toBe('2025-12-29'); // Thursday, across a year boundary
  });
});

describe('weeklySeries', () => {
  const records: GigRecords = {
    shifts: [
      shift('2026-03-02', 10000, 120),
      shift('2026-03-04', 5000, 60),
      shift('2026-03-17', 8000, 240)
    ],
    expenses: [
      { id: 'e', date: '2026-03-05', category: 'gas', amountCents: 3000 }
    ],
    trips: []
  };

  it('includes empty weeks and computes weekly profit and hourly', () => {
    const series = weeklySeries(records, {
      start: '2026-03-02',
      end: '2026-03-22'
    });
    expect(series.map((w) => w.weekStart)).toEqual([
      '2026-03-02',
      '2026-03-09',
      '2026-03-16'
    ]);
    expect(series[0]).toMatchObject({
      grossCents: 15000,
      expensesCents: 3000,
      profitCents: 12000,
      netPerHourCents: 4000
    });
    expect(series[1]).toMatchObject({ grossCents: 0, netPerHourCents: null });
    expect(series[2]).toMatchObject({
      profitCents: 8000,
      netPerHourCents: 2000
    });
  });
});

describe('weekdayPerformance', () => {
  it('compares gross hourly earnings by weekday', () => {
    const points = weekdayPerformance(
      {
        shifts: [
          shift('2026-03-06', 6000, 120),
          shift('2026-03-13', 3000, 60),
          shift('2026-03-02', 1000, 60)
        ],
        expenses: [],
        trips: []
      },
      { start: '2026-03-01', end: '2026-03-31' }
    );
    expect(points).toHaveLength(7);
    expect(points[4]).toMatchObject({
      weekday: 'Fri',
      shifts: 2,
      grossPerHourCents: 3000
    });
    expect(points[0]).toMatchObject({
      weekday: 'Mon',
      grossPerHourCents: 1000
    });
    expect(points[6]).toMatchObject({
      weekday: 'Sun',
      shifts: 0,
      grossPerHourCents: null
    });
  });
});

describe('incomeVolatility', () => {
  const week = (profitCents: number, minutes = 600) => ({
    weekStart: '2026-01-05',
    grossCents: profitCents,
    expensesCents: 0,
    profitCents,
    minutes,
    netPerHourCents: null
  });

  it('needs at least four active weeks', () => {
    expect(incomeVolatility([week(1000), week(2000), week(3000)]).level).toBe(
      'not_enough_data'
    );
  });

  it('classifies steady, variable and volatile income using the sample CV', () => {
    // mean 1000, sample sd of [900,1100,1000,1000] = 81.65 -> CV 0.082
    const steady = incomeVolatility([
      week(900),
      week(1100),
      week(1000),
      week(1000)
    ]);
    expect(steady.level).toBe('steady');
    expect(steady.coefficientOfVariation).toBeCloseTo(0.08165, 4);
    expect(
      incomeVolatility([week(600), week(1400), week(1000), week(1000)]).level
    ).toBe('variable'); // CV 0.327
    expect(
      incomeVolatility([week(200), week(1800), week(500), week(1500)]).level
    ).toBe('volatile'); // CV 0.74
  });

  it('ignores weeks without work and reports the worst active week', () => {
    const v = incomeVolatility([
      week(900),
      week(0, 0),
      week(1100),
      week(1000),
      week(1000)
    ]);
    expect(v.weeks).toBe(4);
    expect(v.worstWeekCents).toBe(900);
  });
});

describe('expensesByCategory', () => {
  it('totals and ranks categories with their share', () => {
    const totals = expensesByCategory(
      {
        shifts: [],
        trips: [],
        expenses: [
          { id: '1', date: '2026-03-01', category: 'gas', amountCents: 6000 },
          { id: '2', date: '2026-03-02', category: 'gas', amountCents: 2000 },
          { id: '3', date: '2026-03-03', category: 'phone', amountCents: 2000 },
          { id: '4', date: '2026-04-01', category: 'phone', amountCents: 9999 }
        ]
      },
      { start: '2026-03-01', end: '2026-03-31' }
    );
    expect(totals).toEqual([
      {
        category: 'gas',
        label: 'Gas / charging',
        amountCents: 8000,
        share: 0.8
      },
      {
        category: 'phone',
        label: 'Phone and data',
        amountCents: 2000,
        share: 0.2
      }
    ]);
  });
});
