import Papa from 'papaparse';
import { toIsoDate, type IsoDate } from '../dates/dates';
import { isCurrencyCode, parseAmount, type MinorUnits } from '../money/money';
import {
  signedAmount,
  type TransactionKind
} from '../transactions/transactions';

/**
 * Importer for Money Tracker's CSV export format:
 *
 *   date;account;tags;amount;currency;description;transfer
 *   19.09.2017;Wallet;food/groceries;-12,50;USD;Lunch;
 *
 * Dates are DD.MM.YYYY and amounts use a comma as the decimal separator.
 * A transfer is two consecutive rows: the source row names the target
 * account in the `transfer` column, and the next row is the target side.
 *
 * Rewritten from the legacy CsvReader, fixing: state shared between
 * imports (rows duplicated on a second import), no support for quoted
 * fields, CRLF handling, only the first "\" tag separator converted, and a
 * crash when a transfer was the last row. Invalid rows are now reported
 * with their line number instead of being silently skipped.
 */
export interface ImportedTransaction {
  /** 1-based line number of the (first) row in the file. */
  line: number;
  kind: TransactionKind;
  date: IsoDate;
  account: string;
  currency: string;
  /** Minor units, using GigFlow's sign convention (expenses negative). */
  amount: MinorUnits;
  tags: string[];
  note?: string;
  linkedAccount?: string;
  linkedCurrency?: string;
  linkedAmount?: MinorUnits;
}

export interface CsvRowError {
  line: number;
  message: string;
}

export interface CsvImportResult {
  transactions: ImportedTransaction[];
  /** Account name -> currencies seen for it. */
  accounts: Map<string, Set<string>>;
  currencies: Set<string>;
  errors: CsvRowError[];
}

export class CsvFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CsvFormatError';
  }
}

const COLUMNS = [
  'date',
  'account',
  'tags',
  'amount',
  'currency',
  'description',
  'transfer'
] as const;
const DATE = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;

interface Row {
  line: number;
  date: string;
  account: string;
  tags: string;
  amount: string;
  currency: string;
  description: string;
  transfer: string;
}

export function parseLegacyCsv(text: string): CsvImportResult {
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), {
    delimiter: ';',
    skipEmptyLines: false
  });
  const lines = parsed.data;
  const header = lines[0];
  if (!header || header.length !== COLUMNS.length) {
    throw new CsvFormatError(
      `Expected a semicolon-separated header with ${COLUMNS.length} columns: ${COLUMNS.join(';')}`
    );
  }

  const result: CsvImportResult = {
    transactions: [],
    accounts: new Map(),
    currencies: new Set(),
    errors: []
  };

  const rows: (Row | CsvRowError)[] = [];
  lines.slice(1).forEach((cells, i) => {
    const line = i + 2;
    if (cells.every((cell) => cell.trim() === '')) return; // blank line
    if (cells.length !== COLUMNS.length) {
      rows.push({
        line,
        message: `Expected ${COLUMNS.length} columns, found ${cells.length}`
      });
      return;
    }
    const [date, account, tags, amount, currency, description, transfer] =
      cells.map((c) => c.trim()) as [
        string,
        string,
        string,
        string,
        string,
        string,
        string
      ];
    rows.push({
      line,
      date,
      account,
      tags,
      amount,
      currency,
      description,
      transfer
    });
  });

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row === undefined) continue;
    if ('message' in row) {
      result.errors.push(row);
      continue;
    }
    try {
      if (row.transfer) {
        const target = rows[i + 1];
        if (!target || 'message' in target) {
          throw new Error('Transfer is missing its second (target) row');
        }
        i++; // the target row is consumed by this transfer
        result.transactions.push(toTransfer(row, target));
      } else {
        result.transactions.push(toIncomeOrExpense(row));
      }
    } catch (error) {
      result.errors.push({ line: row.line, message: (error as Error).message });
    }
  }

  for (const tx of result.transactions) {
    track(result, tx.account, tx.currency);
    if (tx.linkedAccount && tx.linkedCurrency)
      track(result, tx.linkedAccount, tx.linkedCurrency);
  }
  return result;
}

function toIncomeOrExpense(row: Row): ImportedTransaction {
  const amount = amountOf(row);
  const kind: TransactionKind = amount < 0 ? 'expense' : 'income';
  return {
    line: row.line,
    kind,
    date: dateOf(row),
    account: accountOf(row),
    currency: row.currency,
    amount: signedAmount(kind, amount),
    tags: tagsOf(row),
    ...(row.description ? { note: row.description } : {})
  };
}

function toTransfer(source: Row, target: Row): ImportedTransaction {
  return {
    line: source.line,
    kind: 'transfer',
    date: dateOf(source),
    account: accountOf(source),
    currency: source.currency,
    amount: Math.abs(amountOf(source)),
    tags: tagsOf(source),
    ...(source.description ? { note: source.description } : {}),
    linkedAccount: accountOf(target),
    linkedCurrency: target.currency,
    linkedAmount: Math.abs(amountOf(target))
  };
}

function dateOf({ date }: Row): IsoDate {
  const match = DATE.exec(date);
  if (!match) throw new Error(`Invalid date "${date}", expected DD.MM.YYYY`);
  const [, d, m, y] = match.map(Number) as [number, number, number, number];
  return toIsoDate(y, m, d);
}

function amountOf({ amount, currency }: Row): MinorUnits {
  if (!isCurrencyCode(currency))
    throw new Error(`Unknown currency "${currency}"`);
  return parseAmount(amount, currency, { decimalSeparator: ',' });
}

function accountOf({ account }: Row): string {
  if (!account) throw new Error('Account name is empty');
  return account;
}

function tagsOf({ tags }: Row): string[] {
  return tags
    .split(/[/\\]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function track(result: CsvImportResult, account: string, currency: string) {
  const currencies = result.accounts.get(account) ?? new Set<string>();
  currencies.add(currency);
  result.accounts.set(account, currencies);
  result.currencies.add(currency);
}
