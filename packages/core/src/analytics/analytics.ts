import {
  addDays,
  isWithin,
  parseIsoDate,
  type DateRange,
  type IsoDate
} from '../dates/dates';
import type { MinorUnits } from '../money/money';
import { perHour } from '../gig/profit';
import {
  EXPENSE_CATEGORIES,
  shiftEarnings,
  type ExpenseCategory,
  type GigRecords
} from '../gig/records';

/** Monday-based week start for a date (gig pay weeks usually start Monday). */
export function weekStart(date: IsoDate): IsoDate {
  const { year, month, day } = parseIsoDate(date);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0 = Sunday
  return addDays(date, -((weekday + 6) % 7));
}

export interface WeekPoint {
  weekStart: IsoDate;
  grossCents: MinorUnits;
  expensesCents: MinorUnits;
  profitCents: MinorUnits;
  minutes: number;
  netPerHourCents: MinorUnits | null;
}

/** One point per Monday-based week overlapping the range, including empty weeks. */
export function weeklySeries(
  records: GigRecords,
  range: DateRange
): WeekPoint[] {
  const weeks = new Map<IsoDate, WeekPoint>();
  for (let w = weekStart(range.start); w <= range.end; w = addDays(w, 7)) {
    weeks.set(w, {
      weekStart: w,
      grossCents: 0,
      expensesCents: 0,
      profitCents: 0,
      minutes: 0,
      netPerHourCents: null
    });
  }
  for (const shift of records.shifts) {
    if (!isWithin(shift.date, range)) continue;
    const point = weeks.get(weekStart(shift.date));
    if (!point) continue;
    point.grossCents += shiftEarnings(shift);
    point.minutes += shift.minutes;
  }
  for (const expense of records.expenses) {
    if (!isWithin(expense.date, range)) continue;
    const point = weeks.get(weekStart(expense.date));
    if (point) point.expensesCents += expense.amountCents;
  }
  return [...weeks.values()].map((p) => {
    const profitCents = p.grossCents - p.expensesCents;
    return {
      ...p,
      profitCents,
      netPerHourCents: perHour(profitCents, p.minutes)
    };
  });
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export interface WeekdayPoint {
  weekday: (typeof WEEKDAYS)[number];
  shifts: number;
  minutes: number;
  grossCents: MinorUnits;
  grossPerHourCents: MinorUnits | null;
}

/**
 * Gross earnings per hour by day of the week. Uses gross, not net, because
 * most expenses (insurance, phone) can't be tied to a day.
 */
export function weekdayPerformance(
  records: GigRecords,
  range: DateRange
): WeekdayPoint[] {
  const points = WEEKDAYS.map((weekday) => ({
    weekday,
    shifts: 0,
    minutes: 0,
    grossCents: 0
  }));
  for (const shift of records.shifts) {
    if (!isWithin(shift.date, range)) continue;
    const { year, month, day } = parseIsoDate(shift.date);
    const index =
      (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
    const point = points[index];
    if (!point) continue;
    point.shifts += 1;
    point.minutes += shift.minutes;
    point.grossCents += shiftEarnings(shift);
  }
  return points.map((p) => ({
    ...p,
    grossPerHourCents: perHour(p.grossCents, p.minutes)
  }));
}

export type VolatilityLevel =
  'steady' | 'variable' | 'volatile' | 'not_enough_data';

export interface Volatility {
  /** Weeks with any work, used for the statistics. */
  weeks: number;
  meanWeeklyProfitCents: MinorUnits | null;
  /** Coefficient of variation of weekly profit (stdev / mean). */
  coefficientOfVariation: number | null;
  level: VolatilityLevel;
  /** Lowest weekly profit among active weeks: a floor for budgeting. */
  worstWeekCents: MinorUnits | null;
}

/**
 * How much weekly profit swings. Weeks with no shifts are excluded (they are
 * usually time off, not low pay). Needs at least 4 active weeks.
 * Thresholds: CV < 0.25 steady, < 0.5 variable, otherwise volatile.
 */
export function incomeVolatility(weeks: readonly WeekPoint[]): Volatility {
  const active = weeks.filter((w) => w.minutes > 0).map((w) => w.profitCents);
  if (active.length < 4) {
    return {
      weeks: active.length,
      meanWeeklyProfitCents: null,
      coefficientOfVariation: null,
      level: 'not_enough_data',
      worstWeekCents: active.length ? Math.min(...active) : null
    };
  }
  const mean = active.reduce((a, b) => a + b, 0) / active.length;
  // Sample standard deviation (n - 1): we observe a sample of possible weeks.
  const variance =
    active.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (active.length - 1);
  const cv = mean > 0 ? Math.sqrt(variance) / mean : null;
  const level: VolatilityLevel =
    cv === null
      ? 'volatile'
      : cv < 0.25
        ? 'steady'
        : cv < 0.5
          ? 'variable'
          : 'volatile';
  return {
    weeks: active.length,
    meanWeeklyProfitCents: Math.round(mean),
    coefficientOfVariation: cv,
    level,
    worstWeekCents: Math.min(...active)
  };
}

export interface CategoryTotal {
  category: ExpenseCategory;
  label: string;
  amountCents: MinorUnits;
  share: number;
}

export function expensesByCategory(
  records: GigRecords,
  range: DateRange
): CategoryTotal[] {
  const totals = new Map<ExpenseCategory, number>();
  for (const e of records.expenses) {
    if (isWithin(e.date, range)) {
      totals.set(e.category, (totals.get(e.category) ?? 0) + e.amountCents);
    }
  }
  const all = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals]
    .map(([category, amountCents]) => ({
      category,
      label: EXPENSE_CATEGORIES[category].label,
      amountCents,
      share: all > 0 ? amountCents / all : 0
    }))
    .sort((a, b) => b.amountCents - a.amountCents);
}
