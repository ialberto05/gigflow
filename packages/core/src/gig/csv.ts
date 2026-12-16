import Papa from 'papaparse';
import { formatMoney } from '../money/money';
import type { MinorUnits } from '../money/money';
import {
  EXPENSE_CATEGORIES,
  PLATFORMS,
  formatMiles,
  type Expense,
  type Shift,
  type Trip
} from './records';

/**
 * CSV export of gig records, in a format a spreadsheet opens directly and
 * that GigFlow can import back. Amounts are plain decimals ("62.40"),
 * distances in miles with one decimal, durations in minutes.
 */

const dollars = (cents: MinorUnits) =>
  formatMoney(cents, 'USD', { symbol: false }).replace(/,/g, '');
const miles = (tenths: number) => formatMiles(tenths).replace(/,/g, '');

/**
 * Spreadsheet apps run cells that start with = + - @ (or a tab/CR) as
 * formulas, which a malicious note could abuse ("CSV injection"). Prefix
 * such text cells with an apostrophe so they display as text (OWASP).
 */
export function safeCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function toCsv(header: string[], rows: string[][]): string {
  return (
    Papa.unparse(
      { fields: header, data: rows.map((r) => r.map(safeCell)) },
      { newline: '\r\n' }
    ) + '\r\n'
  );
}

export const SHIFT_CSV_HEADER = [
  'date',
  'platform',
  'minutes',
  'pay',
  'tips',
  'miles'
];
export const EXPENSE_CSV_HEADER = [
  'date',
  'category',
  'amount',
  'platform',
  'note'
];
export const TRIP_CSV_HEADER = ['date', 'miles', 'purpose'];

export function shiftsToCsv(shifts: readonly Shift[]): string {
  return toCsv(
    SHIFT_CSV_HEADER,
    shifts.map((s) => [
      s.date,
      s.platform,
      String(s.minutes),
      dollars(s.payCents),
      dollars(s.tipsCents),
      miles(s.milesTenths)
    ])
  );
}

export function expensesToCsv(expenses: readonly Expense[]): string {
  return toCsv(
    EXPENSE_CSV_HEADER,
    expenses.map((e) => [
      e.date,
      e.category,
      dollars(e.amountCents),
      e.platform ?? '',
      e.note ?? ''
    ])
  );
}

export function tripsToCsv(trips: readonly Trip[]): string {
  return toCsv(
    TRIP_CSV_HEADER,
    trips.map((t) => [t.date, miles(t.milesTenths), t.purpose])
  );
}

/** Human-readable labels, exported for documentation of the CSV format. */
export const CSV_CODES = {
  platforms: Object.keys(PLATFORMS),
  categories: Object.keys(EXPENSE_CATEGORIES)
};
