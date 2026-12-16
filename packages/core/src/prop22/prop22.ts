import { weekStart } from '../analytics/analytics';
import type { DateRange, IsoDate } from '../dates/dates';
import { isWithin } from '../dates/dates';
import type { MinorUnits } from '../money/money';
import { PLATFORMS, type Platform, type Shift } from '../gig/records';

/**
 * California Proposition 22 earnings check (Business and Professions Code
 * §§ 7448-7467). For each earnings period, an app-based driver's net
 * earnings, excluding tips, must be at least:
 *
 *   120% of the applicable minimum wage × engaged time
 *   + the per-mile rate × engaged miles
 *
 * Engaged time runs from accepting a request to completing it. Workers
 * read engaged time and miles from each app's earnings statement.
 */

export interface Prop22Year {
  /** California statewide minimum wage, cents per hour. */
  stateMinimumWageCents: MinorUnits;
  /** Per engaged mile, cents (set yearly by the State Treasurer). */
  perMileCents: MinorUnits;
  sources: string[];
}

export const PROP22_YEARS: Record<number, Prop22Year> = {
  2025: {
    stateMinimumWageCents: 1650,
    perMileCents: 36,
    sources: [
      'https://www.dir.ca.gov/dlse/minimum_wage.htm',
      'https://www.treasurer.ca.gov/prop-22.asp'
    ]
  },
  2026: {
    stateMinimumWageCents: 1690,
    perMileCents: 37,
    sources: [
      'https://www.dir.ca.gov/IWC/MW-2026.pdf',
      'https://www.treasurer.ca.gov/news/releases/2025/54.pdf'
    ]
  }
};

export const PROP22_MULTIPLIER = 1.2;

export interface Prop22Period {
  platform: Platform;
  label: string;
  /** Monday of the week used as the earnings period. */
  weekStart: IsoDate;
  shifts: number;
  engagedMinutes: number;
  engagedMilesTenths: number;
  /** App pay without tips. */
  payCents: MinorUnits;
  floorCents: MinorUnits;
  /** How far pay fell short of the floor (0 when it met it). */
  shortfallCents: MinorUnits;
  minimumWageCents: MinorUnits;
}

export interface Prop22Check {
  periods: Prop22Period[];
  /** Periods where pay was below the floor. */
  shortfalls: Prop22Period[];
  totalShortfallCents: MinorUnits;
  /** Shifts in range that cannot be checked: no engaged time logged, or no Prop 22 rates configured for their year. */
  uncheckedShifts: number;
}

export interface Prop22Options {
  range: DateRange;
  /** A higher local minimum wage, if the worker's city has one. */
  localMinimumWageCents?: MinorUnits | null;
}

/** Floor in cents, unrounded: 120% of the wage for engaged time plus the mileage rate. */
export function prop22FloorExact(
  engagedMinutes: number,
  engagedMilesTenths: number,
  minimumWageCents: MinorUnits,
  perMileCents: MinorUnits
): number {
  const time = (engagedMinutes * minimumWageCents * PROP22_MULTIPLIER) / 60;
  const distance = (engagedMilesTenths * perMileCents) / 10;
  return time + distance;
}

/** Rounds to whole cents after removing sub-cent float noise. */
const roundCents = (value: number) => Math.round(Number(value.toFixed(6)));

export function checkProp22(
  shifts: readonly Shift[],
  { range, localMinimumWageCents }: Prop22Options
): Prop22Check {
  interface Totals {
    minutes: number;
    miles: number;
    pay: number;
    shifts: number;
    floor: number;
    wage: number;
  }
  const totals = new Map<string, Totals>();
  let uncheckedShifts = 0;

  for (const shift of shifts) {
    if (!isWithin(shift.date, range)) continue;
    // Each shift uses its own year's rates, so a week across New Year is right.
    const year = PROP22_YEARS[Number(shift.date.slice(0, 4))];
    if (shift.engagedMinutes == null || !year) {
      uncheckedShifts++;
      continue;
    }
    const wage = Math.max(
      year.stateMinimumWageCents,
      localMinimumWageCents ?? 0
    );
    const miles = shift.engagedMilesTenths ?? 0;
    const key = `${shift.platform}|${weekStart(shift.date)}`;
    const t = totals.get(key) ?? {
      minutes: 0,
      miles: 0,
      pay: 0,
      shifts: 0,
      floor: 0,
      wage: 0
    };
    t.minutes += shift.engagedMinutes;
    t.miles += miles;
    t.pay += shift.payCents;
    t.shifts += 1;
    t.floor += prop22FloorExact(
      shift.engagedMinutes,
      miles,
      wage,
      year.perMileCents
    );
    t.wage = Math.max(t.wage, wage);
    totals.set(key, t);
  }

  const periods: Prop22Period[] = [...totals].map(([key, t]) => {
    const [platform, week] = key.split('|') as [Platform, IsoDate];
    const floorCents = roundCents(t.floor);
    return {
      platform,
      label: PLATFORMS[platform].label,
      weekStart: week,
      shifts: t.shifts,
      engagedMinutes: t.minutes,
      engagedMilesTenths: t.miles,
      payCents: t.pay,
      floorCents,
      shortfallCents: Math.max(0, floorCents - t.pay),
      minimumWageCents: t.wage
    };
  });
  periods.sort((a, b) =>
    a.weekStart === b.weekStart
      ? a.label.localeCompare(b.label)
      : a.weekStart < b.weekStart
        ? 1
        : -1
  );
  const shortfalls = periods.filter((p) => p.shortfallCents > 0);
  return {
    periods,
    shortfalls,
    totalShortfallCents: shortfalls.reduce(
      (sum, p) => sum + p.shortfallCents,
      0
    ),
    uncheckedShifts
  };
}
