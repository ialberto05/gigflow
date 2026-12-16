import { isWithin, type DateRange } from '../dates/dates';
import type { MinorUnits } from '../money/money';
import {
  EXPENSE_CATEGORIES,
  PLATFORMS,
  shiftEarnings,
  type GigRecords,
  type Platform
} from './records';

/**
 * "True profit" and "actual hourly earnings" for gig work.
 *
 * Two different profits matter to a gig worker:
 * - Cash profit: what they kept. Gross earnings minus every expense they paid.
 * - Taxable profit: what they owe tax on. Under the IRS standard mileage
 *   method, vehicle operating costs (gas, maintenance, insurance, car
 *   payments) are replaced by a per-mile deduction, so:
 *   gross - mileage deduction - non-vehicle expenses.
 */

export interface ProfitOptions {
  range: DateRange;
  /**
   * IRS standard mileage rate in tenths of a cent per mile, so 72.5¢ is 725.
   * Integer to keep the deduction exact.
   */
  mileageRateTenthCents: number;
}

export interface PlatformSummary {
  platform: Platform;
  label: string;
  shifts: number;
  minutes: number;
  milesTenths: number;
  grossCents: MinorUnits;
  tipsCents: MinorUnits;
  /** Expenses tagged with this platform. */
  directExpensesCents: MinorUnits;
  /** This platform's share of untagged expenses (allocated by miles). */
  sharedExpensesCents: MinorUnits;
  profitCents: MinorUnits;
  /** Share of total gross earnings, 0..1. */
  shareOfGross: number;
  grossPerHourCents: MinorUnits | null;
  netPerHourCents: MinorUnits | null;
}

export interface ProfitSummary {
  shifts: number;
  minutes: number;
  shiftMilesTenths: number;
  tripMilesTenths: number;
  milesTenths: number;
  payCents: MinorUnits;
  tipsCents: MinorUnits;
  grossCents: MinorUnits;
  expensesCents: MinorUnits;
  vehicleExpensesCents: MinorUnits;
  otherExpensesCents: MinorUnits;
  /** Gross minus all expenses: what the worker actually kept. */
  profitCents: MinorUnits;
  mileageDeductionCents: MinorUnits;
  /** Gross minus mileage deduction minus non-vehicle expenses. */
  taxableProfitCents: MinorUnits;
  grossPerHourCents: MinorUnits | null;
  netPerHourCents: MinorUnits | null;
  netPerMileCents: MinorUnits | null;
  byPlatform: PlatformSummary[];
}

export function mileageDeduction(
  milesTenths: number,
  rateTenthCents: number
): MinorUnits {
  // tenths of a mile × tenths of a cent = hundredths of a cent
  return Math.round((milesTenths * rateTenthCents) / 100);
}

/** Cents per hour, or null when no time was logged. */
export function perHour(cents: MinorUnits, minutes: number): MinorUnits | null {
  return minutes > 0 ? Math.round((cents * 60) / minutes) : null;
}

export function summarizeProfit(
  records: GigRecords,
  { range, mileageRateTenthCents }: ProfitOptions
): ProfitSummary {
  const shifts = records.shifts.filter((s) => isWithin(s.date, range));
  const expenses = records.expenses.filter((e) => isWithin(e.date, range));
  const trips = records.trips.filter((t) => isWithin(t.date, range));

  const sum = <T>(items: readonly T[], f: (item: T) => number) =>
    items.reduce((total, item) => total + f(item), 0);

  const payCents = sum(shifts, (s) => s.payCents);
  const tipsCents = sum(shifts, (s) => s.tipsCents);
  const grossCents = payCents + tipsCents;
  const minutes = sum(shifts, (s) => s.minutes);
  const shiftMilesTenths = sum(shifts, (s) => s.milesTenths);
  const tripMilesTenths = sum(trips, (t) => t.milesTenths);
  const milesTenths = shiftMilesTenths + tripMilesTenths;

  const expensesCents = sum(expenses, (e) => e.amountCents);
  const vehicleExpensesCents = sum(expenses, (e) =>
    EXPENSE_CATEGORIES[e.category].vehicle ? e.amountCents : 0
  );
  const otherExpensesCents = expensesCents - vehicleExpensesCents;
  const profitCents = grossCents - expensesCents;
  const deduction = mileageDeduction(milesTenths, mileageRateTenthCents);

  // Per-platform breakdown
  const platforms = [...new Set(shifts.map((s) => s.platform))];
  const shared = sum(expenses, (e) => (e.platform ? 0 : e.amountCents));
  const weights = platforms.map((p) => {
    const own = shifts.filter((s) => s.platform === p);
    return shiftMilesTenths > 0
      ? sum(own, (s) => s.milesTenths)
      : sum(own, (s) => s.minutes);
  });
  const sharedSplit = allocate(shared, weights);

  const byPlatform = platforms
    .map((platform, i): PlatformSummary => {
      const own = shifts.filter((s) => s.platform === platform);
      const gross = sum(own, shiftEarnings);
      const mins = sum(own, (s) => s.minutes);
      const direct = sum(expenses, (e) =>
        e.platform === platform ? e.amountCents : 0
      );
      const sharedCents = sharedSplit[i] ?? 0;
      const profit = gross - direct - sharedCents;
      return {
        platform,
        label: PLATFORMS[platform].label,
        shifts: own.length,
        minutes: mins,
        milesTenths: sum(own, (s) => s.milesTenths),
        grossCents: gross,
        tipsCents: sum(own, (s) => s.tipsCents),
        directExpensesCents: direct,
        sharedExpensesCents: sharedCents,
        profitCents: profit,
        shareOfGross: grossCents > 0 ? gross / grossCents : 0,
        grossPerHourCents: perHour(gross, mins),
        netPerHourCents: perHour(profit, mins)
      };
    })
    .sort((a, b) => b.grossCents - a.grossCents);

  return {
    shifts: shifts.length,
    minutes,
    shiftMilesTenths,
    tripMilesTenths,
    milesTenths,
    payCents,
    tipsCents,
    grossCents,
    expensesCents,
    vehicleExpensesCents,
    otherExpensesCents,
    profitCents,
    mileageDeductionCents: deduction,
    taxableProfitCents: grossCents - deduction - otherExpensesCents,
    grossPerHourCents: perHour(grossCents, minutes),
    netPerHourCents: perHour(profitCents, minutes),
    netPerMileCents:
      milesTenths > 0 ? Math.round((profitCents * 10) / milesTenths) : null,
    byPlatform
  };
}

/**
 * Split `total` cents in proportion to `weights` so that the parts are whole
 * cents and add up to exactly `total` (largest-remainder method). With no
 * usable weights, the total is split evenly.
 */
export function allocate(
  total: MinorUnits,
  weights: readonly number[]
): MinorUnits[] {
  if (weights.length === 0) return [];
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const effective = weightSum > 0 ? weights : weights.map(() => 1);
  const effectiveSum = weightSum > 0 ? weightSum : weights.length;

  const exact = effective.map((w) => (total * w) / effectiveSum);
  const parts = exact.map((x) => Math.floor(x));
  let remainder = total - parts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (remainder <= 0) break;
    parts[i] = (parts[i] ?? 0) + 1;
    remainder--;
  }
  return parts;
}
