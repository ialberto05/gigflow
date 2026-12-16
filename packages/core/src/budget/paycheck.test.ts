import { describe, expect, it } from 'vitest';
import type { WeekPoint } from '../analytics/analytics';
import { percentile, steadyPaycheck } from './paycheck';

const week = (
  i: number,
  grossCents: number,
  profitCents: number
): WeekPoint => ({
  weekStart: `2026-01-${String(5 + i * 7).padStart(2, '0')}`,
  grossCents,
  expensesCents: grossCents - profitCents,
  profitCents,
  minutes: 600,
  netPerHourCents: null
});

describe('percentile', () => {
  it('interpolates like PERCENTILE.INC', () => {
    expect(percentile([1, 2, 3, 4], 0.25)).toBe(1.75);
    expect(percentile([40, 10, 30, 20], 0.5)).toBe(25);
    expect(percentile([7], 0.25)).toBe(7);
    expect(() => percentile([], 0.5)).toThrow();
  });
});

describe('steadyPaycheck', () => {
  it('needs four weeks of history', () => {
    const p = steadyPaycheck(
      [week(0, 1000, 800), week(1, 1000, 800), week(2, 1000, 800)],
      0.1
    );
    expect(p).toMatchObject({
      weeks: 3,
      weeklyPaycheckCents: null,
      bufferCents: null
    });
  });

  it('suggests the lower-quartile spendable week and the buffer it needs', () => {
    // Reserve 10% of gross. Spendable = profit - reserve:
    //   600-60=540, 300-30=270, 500-50=450, 0-0=0 (week off), 800-80=720   (dollars)
    // sorted 0, 270, 450, 540, 720 -> 25th percentile at rank 1 = 270 -> paycheck $270
    // running balance (spendable - 270): +270, 270, 450, 180, 630 -> never below 0
    const weeks = [
      week(0, 60000, 60000),
      week(1, 30000, 30000),
      week(2, 50000, 50000),
      week(3, 0, 0),
      week(4, 80000, 80000)
    ];
    const p = steadyPaycheck(weeks, 0.1);
    expect(p.spendable.map((s) => s.cents)).toEqual([
      54000, 27000, 45000, 0, 72000
    ]);
    expect(p.weeklyPaycheckCents).toBe(27000);
    expect(p.bufferCents).toBe(0);
    expect(p.averageSpendableCents).toBe(39600);
  });

  it('sizes the buffer from the deepest dip of the running balance', () => {
    // Spendable (dollars): 400, 100, 100, 600, 50, 50, 500, 500
    // sorted 50, 50, 100, 100, 400, 500, 500, 600; 25th percentile at rank 1.75
    //   = 50 + 0.75 × (100 - 50) = 87.5 -> rounded down to $85
    // Running balance never goes below zero -> no buffer needed.
    const weeks = [400, 100, 100, 600, 50, 50, 500, 500].map((d, i) =>
      week(i, d * 100, d * 100)
    );
    const p = steadyPaycheck(weeks, 0);
    expect(p.weeklyPaycheckCents).toBe(8500);
    expect(p.bufferCents).toBe(0);

    // Same weeks, slow ones first: balance -35, -70, -55, -40, +275, ... -> buffer $70.
    const slowFirst = [50, 50, 100, 100, 400, 500, 500, 600].map((d, i) =>
      week(i, d * 100, d * 100)
    );
    expect(steadyPaycheck(slowFirst, 0).bufferCents).toBe(7000);
  });

  it('uses only the 12 most recent weeks and never suggests a negative paycheck', () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      week(i, 0, i < 8 ? 100000 : -1000)
    );
    const p = steadyPaycheck(many, 0.15);
    expect(p.weeks).toBe(12);
    expect(p.weeklyPaycheckCents).toBe(0);
    expect(p.bufferCents).toBe(12000); // twelve weeks of -$10
  });
});
