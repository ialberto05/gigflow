import type { IsoDate } from '../dates/dates';
import type { MinorUnits } from '../money/money';

/**
 * Gig-work records. These are GigFlow's own domain model: not part of the
 * inherited Money Tracker code.
 *
 * All money is integer cents (USD for the MVP). Distances are stored as
 * integer tenths of a mile, so 12.4 miles is 124, which keeps sums exact.
 */

export const PLATFORMS = {
  doordash: { label: 'DoorDash', kind: 'delivery' },
  ubereats: { label: 'Uber Eats', kind: 'delivery' },
  instacart: { label: 'Instacart', kind: 'delivery' },
  grubhub: { label: 'Grubhub', kind: 'delivery' },
  amazonflex: { label: 'Amazon Flex', kind: 'delivery' },
  uber: { label: 'Uber (rides)', kind: 'rideshare' },
  lyft: { label: 'Lyft', kind: 'rideshare' },
  other: { label: 'Other', kind: 'other' }
} as const satisfies Record<
  string,
  { label: string; kind: 'delivery' | 'rideshare' | 'other' }
>;

export type Platform = keyof typeof PLATFORMS;

export function isPlatform(value: string): value is Platform {
  return Object.hasOwn(PLATFORMS, value);
}

/**
 * Expense categories, mapped to the IRS Schedule C line they usually belong
 * on. `vehicle` marks costs of operating the car: under the standard mileage
 * method these are already covered by the per-mile rate and are not
 * deducted separately (parking and tolls are the exception).
 */
export const EXPENSE_CATEGORIES = {
  gas: {
    label: 'Gas / charging',
    scheduleC: 'Car and truck expenses',
    vehicle: true
  },
  maintenance: {
    label: 'Maintenance and repairs',
    scheduleC: 'Car and truck expenses',
    vehicle: true
  },
  insurance: {
    label: 'Car insurance',
    scheduleC: 'Car and truck expenses',
    vehicle: true
  },
  vehicle_payment: {
    label: 'Car payment or lease',
    scheduleC: 'Car and truck expenses',
    vehicle: true
  },
  car_wash: {
    label: 'Car wash',
    scheduleC: 'Car and truck expenses',
    vehicle: true
  },
  parking_tolls: {
    label: 'Parking and tolls',
    scheduleC: 'Car and truck expenses',
    vehicle: false
  },
  phone: { label: 'Phone and data', scheduleC: 'Utilities', vehicle: false },
  supplies: {
    label: 'Supplies (bags, chargers, mounts)',
    scheduleC: 'Supplies',
    vehicle: false
  },
  fees: {
    label: 'Fees and subscriptions',
    scheduleC: 'Other expenses',
    vehicle: false
  },
  other: {
    label: 'Other business expense',
    scheduleC: 'Other expenses',
    vehicle: false
  }
} as const satisfies Record<
  string,
  { label: string; scheduleC: string; vehicle: boolean }
>;

export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;

export function isExpenseCategory(value: string): value is ExpenseCategory {
  return Object.hasOwn(EXPENSE_CATEGORIES, value);
}

/** One work session on one platform. */
export interface Shift {
  id: string;
  date: IsoDate;
  platform: Platform;
  /** Time worked, in minutes. */
  minutes: number;
  /** Base pay plus promotions/bonuses, in cents. */
  payCents: MinorUnits;
  /** Customer tips, in cents. */
  tipsCents: MinorUnits;
  /** Business miles driven during the shift, in tenths of a mile. */
  milesTenths: number;
  /**
   * Engaged time (accepted request -> completed), from the app's earnings
   * statement. Optional; used for the California Prop 22 check.
   */
  engagedMinutes?: number | null;
  /** Engaged miles, in tenths of a mile. Optional; for the Prop 22 check. */
  engagedMilesTenths?: number | null;
}

export interface Expense {
  id: string;
  date: IsoDate;
  category: ExpenseCategory;
  amountCents: MinorUnits;
  /** Set when the expense belongs to one platform (e.g. an insulated bag). */
  platform?: Platform | undefined;
  note?: string | undefined;
}

/** Business miles outside a shift, e.g. a trip to buy supplies. */
export interface Trip {
  id: string;
  date: IsoDate;
  milesTenths: number;
  purpose: string;
}

export interface GigRecords {
  shifts: readonly Shift[];
  expenses: readonly Expense[];
  trips: readonly Trip[];
}

/** Parse a distance like "12.4" into tenths of a mile (124). */
export function parseMiles(input: string): number {
  const text = input.trim();
  if (!/^\d+(\.\d)?$/.test(text)) {
    throw new Error(
      `Invalid distance "${input}": use miles with at most one decimal`
    );
  }
  const [whole = '0', fraction = '0'] = text.split('.');
  return Number(whole) * 10 + Number(fraction);
}

export function formatMiles(tenths: number): string {
  return (tenths / 10).toLocaleString('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
}

export function shiftEarnings(shift: Shift): MinorUnits {
  return shift.payCents + shift.tipsCents;
}
