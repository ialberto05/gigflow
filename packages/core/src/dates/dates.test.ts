import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  bucketEnd,
  bucketsInRange,
  daysInMonth,
  isIsoDate,
  isWithin,
  monthRange,
  todayIso,
  toIsoDate,
  yearRange
} from './dates';

describe('calendar dates', () => {
  it('validates real calendar dates only', () => {
    expect(isIsoDate('2026-04-15')).toBe(true);
    expect(isIsoDate('2024-02-29')).toBe(true); // leap year
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('2026-4-15')).toBe(false);
    expect(isIsoDate('15.04.2026')).toBe(false);
  });

  it('knows month lengths', () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it('builds and rejects dates', () => {
    expect(toIsoDate(2026, 3, 8)).toBe('2026-03-08');
    expect(() => toIsoDate(2026, 2, 30)).toThrow('Invalid date');
  });

  it('adds months with end-of-month clamping and year rollover', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
    expect(addMonths('2026-03-15', -3)).toBe('2025-12-15');
  });

  it('adds days across month, year and DST boundaries', () => {
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09'); // US DST starts
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('builds month and year ranges', () => {
    expect(monthRange(2026, 2)).toEqual({
      start: '2026-02-01',
      end: '2026-02-28'
    });
    expect(yearRange(2026)).toEqual({ start: '2026-01-01', end: '2026-12-31' });
    expect(isWithin('2026-02-28', monthRange(2026, 2))).toBe(true);
    expect(isWithin('2026-03-01', monthRange(2026, 2))).toBe(false);
  });

  it('lists buckets for a range', () => {
    expect(bucketsInRange(yearRange(2026), 'month')).toHaveLength(12);
    expect(
      bucketsInRange({ start: '2026-11-20', end: '2027-01-05' }, 'month')
    ).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(bucketsInRange(monthRange(2026, 2), 'day')).toHaveLength(28);
    expect(bucketEnd('2028-02', 'month')).toBe('2028-02-29');
  });

  it('computes "today" in the user’s time zone, not the machine’s', () => {
    // 2026-04-15 05:30 UTC is still April 14 in California.
    const instant = new Date('2026-04-15T05:30:00Z');
    expect(todayIso('America/Los_Angeles', instant)).toBe('2026-04-14');
    expect(todayIso('UTC', instant)).toBe('2026-04-15');
  });
});
