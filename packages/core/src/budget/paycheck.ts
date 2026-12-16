import type { WeekPoint } from '../analytics/analytics';
import type { MinorUnits } from '../money/money';

/**
 * "Pay yourself a steady paycheck" from irregular income.
 *
 * Spendable per week = profit after expenses − the tax reserve on that
 * week's earnings. The suggested paycheck is the lower quartile of recent
 * spendable weeks (rounded down to $5): three weeks out of four you would
 * have earned at least that much. The buffer is the deepest dip a running
 * balance would have taken paying that amount every week: the cash to keep
 * aside so slow weeks never interrupt the paycheck.
 */

export const PAYCHECK_WINDOW_WEEKS = 12;
export const PAYCHECK_MIN_WEEKS = 4;
const ROUND_TO_CENTS = 500;

export interface Paycheck {
  /** Weeks used (most recent full weeks, at most 12). */
  weeks: number;
  /** null when there are fewer than 4 weeks of history. */
  weeklyPaycheckCents: MinorUnits | null;
  bufferCents: MinorUnits | null;
  averageSpendableCents: MinorUnits | null;
  /** Spendable amount per week, oldest first. */
  spendable: { weekStart: string; cents: MinorUnits }[];
}

/** Percentile with linear interpolation between closest ranks (Excel PERCENTILE.INC). */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) throw new Error('percentile of an empty list');
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (sorted.length - 1) * p;
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  const a = sorted[lo] ?? 0;
  const b = sorted[hi] ?? a;
  return a + (b - a) * (rank - lo);
}

/**
 * @param fullWeeks complete Monday-Sunday weeks, oldest first (weeks with no
 *   work count: time off is real for a budget).
 * @param reserveRate share of each payout set aside for taxes, 0..1.
 */
export function steadyPaycheck(
  fullWeeks: readonly WeekPoint[],
  reserveRate: number
): Paycheck {
  const recent = fullWeeks.slice(-PAYCHECK_WINDOW_WEEKS);
  const spendable = recent.map((w) => ({
    weekStart: w.weekStart,
    cents: w.profitCents - Math.round(w.grossCents * reserveRate)
  }));
  if (spendable.length < PAYCHECK_MIN_WEEKS) {
    return {
      weeks: spendable.length,
      weeklyPaycheckCents: null,
      bufferCents: null,
      averageSpendableCents: null,
      spendable
    };
  }
  const amounts = spendable.map((s) => s.cents);
  const quartile = percentile(amounts, 0.25);
  const weeklyPaycheckCents = Math.max(
    0,
    Math.floor(quartile / ROUND_TO_CENTS) * ROUND_TO_CENTS
  );

  let balance = 0;
  let lowest = 0;
  for (const cents of amounts) {
    balance += cents - weeklyPaycheckCents;
    lowest = Math.min(lowest, balance);
  }
  return {
    weeks: spendable.length,
    weeklyPaycheckCents,
    bufferCents: lowest < 0 ? -lowest : 0,
    averageSpendableCents: Math.round(
      amounts.reduce((a, b) => a + b, 0) / amounts.length
    ),
    spendable
  };
}
