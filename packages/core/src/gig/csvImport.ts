import Papa from 'papaparse';
import { isIsoDate } from '../dates/dates';
import { parseAmount } from '../money/money';
import { EXPENSE_CSV_HEADER, SHIFT_CSV_HEADER, TRIP_CSV_HEADER } from './csv';
import {
  isExpenseCategory,
  isPlatform,
  parseMiles,
  type Expense,
  type Shift,
  type Trip
} from './records';

/**
 * Import of GigFlow's own CSV format (what the export writes), so data can
 * round-trip through a spreadsheet. Every row is validated; errors carry
 * the spreadsheet line number so they are easy to fix. Import is
 * all-or-nothing: callers should save nothing when there are errors.
 */

export const MAX_IMPORT_ROWS = 5000;

export interface ImportError {
  /** 1-based line in the file (the header is line 1). */
  line: number;
  message: string;
}

export interface ImportResult<T> {
  rows: T[];
  errors: ImportError[];
}

type ShiftInput = Omit<Shift, 'id'>;
type ExpenseInput = Omit<Expense, 'id'>;
type TripInput = Omit<Trip, 'id'>;

class RowError extends Error {}

/** Undo the export's formula guard ("'=..." -> "=..."). */
const unguard = (value: string) =>
  /^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value;

function parseRows<T>(
  text: string,
  expectedHeader: readonly string[],
  required: readonly string[],
  toRow: (get: (column: string) => string) => T
): ImportResult<T> {
  const parsed = Papa.parse<Record<string, string>>(
    text.replace(/^\uFEFF/, ''),
    {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => h.trim().toLowerCase()
    }
  );
  const fields = parsed.meta.fields ?? [];
  const missing = required.filter((c) => !fields.includes(c));
  if (missing.length) {
    return {
      rows: [],
      errors: [
        {
          line: 1,
          message: `Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Expected: ${expectedHeader.join(', ')}.`
        }
      ]
    };
  }
  if (parsed.data.length > MAX_IMPORT_ROWS) {
    return {
      rows: [],
      errors: [
        {
          line: 1,
          message: `Too many rows (${parsed.data.length}); import at most ${MAX_IMPORT_ROWS} at a time.`
        }
      ]
    };
  }
  const rows: T[] = [];
  const errors: ImportError[] = [];
  parsed.data.forEach((record, index) => {
    const line = index + 2;
    const get = (column: string) => unguard((record[column] ?? '').trim());
    try {
      rows.push(toRow(get));
    } catch (error) {
      errors.push({
        line,
        message: error instanceof RowError ? error.message : 'Unreadable row.'
      });
    }
  });
  for (const e of parsed.errors) {
    if (e.type !== 'FieldMismatch')
      errors.push({ line: (e.row ?? 0) + 2, message: e.message });
  }
  errors.sort((a, b) => a.line - b.line);
  return { rows: errors.length ? [] : rows, errors };
}

function date(value: string): string {
  if (!isIsoDate(value))
    throw new RowError(`date "${value}" must be a real date as YYYY-MM-DD`);
  return value;
}

function cents(
  value: string,
  column: string,
  { required = true, positive = false } = {}
): number {
  if (!value) {
    if (required) throw new RowError(`${column} is required`);
    return 0;
  }
  let amount: number;
  try {
    amount = parseAmount(value, 'USD');
  } catch {
    throw new RowError(`${column} "${value}" is not an amount like 42.50`);
  }
  if (amount < 0 || (positive && amount === 0))
    throw new RowError(
      `${column} must be ${positive ? 'more than zero' : 'zero or more'}`
    );
  return amount;
}

function tenths(
  value: string,
  column: string,
  { required = false } = {}
): number {
  if (!value) {
    if (required) throw new RowError(`${column} is required`);
    return 0;
  }
  try {
    return parseMiles(value);
  } catch {
    throw new RowError(
      `${column} "${value}" must be miles with at most one decimal`
    );
  }
}

function platform(value: string) {
  if (!isPlatform(value))
    throw new RowError(
      `platform "${value}" is not one of the supported codes (e.g. doordash, ubereats, instacart)`
    );
  return value;
}

export function parseShiftsCsv(text: string): ImportResult<ShiftInput> {
  return parseRows(
    text,
    SHIFT_CSV_HEADER,
    ['date', 'platform', 'minutes', 'pay'],
    (get) => {
      const minutes = Number(get('minutes'));
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
        throw new RowError('minutes must be a whole number from 1 to 1440');
      return {
        date: date(get('date')),
        platform: platform(get('platform')),
        minutes,
        payCents: cents(get('pay'), 'pay'),
        tipsCents: cents(get('tips'), 'tips', { required: false }),
        milesTenths: tenths(get('miles'), 'miles')
      };
    }
  );
}

export function parseExpensesCsv(text: string): ImportResult<ExpenseInput> {
  return parseRows(
    text,
    EXPENSE_CSV_HEADER,
    ['date', 'category', 'amount'],
    (get) => {
      const category = get('category');
      if (!isExpenseCategory(category))
        throw new RowError(
          `category "${category}" is not one of the supported codes (e.g. gas, phone, supplies)`
        );
      const app = get('platform');
      const note = get('note');
      if (note.length > 200)
        throw new RowError('note must be 200 characters or fewer');
      return {
        date: date(get('date')),
        category,
        amountCents: cents(get('amount'), 'amount', { positive: true }),
        platform: app ? platform(app) : undefined,
        note: note || undefined
      };
    }
  );
}

export function parseTripsCsv(text: string): ImportResult<TripInput> {
  return parseRows(
    text,
    TRIP_CSV_HEADER,
    ['date', 'miles', 'purpose'],
    (get) => {
      const milesTenths = tenths(get('miles'), 'miles', { required: true });
      if (milesTenths === 0) throw new RowError('miles must be more than zero');
      const purpose = get('purpose');
      if (!purpose || purpose.length > 120)
        throw new RowError('purpose is required (at most 120 characters)');
      return { date: date(get('date')), milesTenths, purpose };
    }
  );
}
