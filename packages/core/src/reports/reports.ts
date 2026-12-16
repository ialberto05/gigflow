import {
  bucketEnd,
  bucketOf,
  bucketsInRange,
  isWithin,
  type DateRange,
  type Granularity,
  type IsoDate
} from '../dates/dates';
import {
  convertToBase,
  type ExchangeRates,
  type MinorUnits
} from '../money/money';
import type { Transaction } from '../transactions/transactions';

/**
 * Report builders. Ported and rewritten from Money Tracker's
 * ExpenseIncomeData, ExpenseTagsData and NetWorthData.
 *
 * Differences from the original (see the Phase 1 report):
 * - Results are exact minor units; rounding for display is the UI's job.
 * - Buckets are ISO keys ("2026-04" or "2026-04-15"), not locale labels.
 * - A transaction with an excluded tag is skipped entirely. The original
 *   subtracted it from both the income and expense series, which
 *   understated income.
 */
export interface ReportOptions {
  range: DateRange;
  granularity: Granularity;
  /** Currency the report is expressed in. */
  base: string;
  rates?: ExchangeRates;
  /** Transactions carrying any of these tags are left out. */
  excludeTags?: readonly string[];
}

export interface ExpenseIncomeReport {
  buckets: string[];
  /** Positive minor units per bucket. */
  income: MinorUnits[];
  /** Positive minor units per bucket. */
  expense: MinorUnits[];
  /** income - expense per bucket. */
  net: MinorUnits[];
}

export function expenseIncomeReport(
  transactions: readonly Transaction[],
  options: ReportOptions
): ExpenseIncomeReport {
  const buckets = bucketsInRange(options.range, options.granularity);
  const index = new Map(buckets.map((key, i) => [key, i]));
  const income = new Array<number>(buckets.length).fill(0);
  const expense = new Array<number>(buckets.length).fill(0);

  for (const tx of included(transactions, options)) {
    if (tx.kind === 'transfer') continue;
    const i = index.get(bucketOf(tx.date, options.granularity));
    if (i === undefined) continue;
    const amount = Math.abs(inBase(tx, options));
    const series = tx.kind === 'income' ? income : expense;
    series[i] = (series[i] ?? 0) + amount;
  }

  const roundedIncome = income.map(Math.round);
  const roundedExpense = expense.map(Math.round);
  return {
    buckets,
    income: roundedIncome,
    expense: roundedExpense,
    net: roundedIncome.map((value, i) => value - (roundedExpense[i] ?? 0))
  };
}

export interface TagTotal {
  tag: string;
  /** Positive minor units. */
  amount: MinorUnits;
}

/**
 * Expense totals per tag, largest first. An expense with several tags counts
 * toward each of them, so totals can add up to more than total spending.
 */
export function expenseByTagReport(
  transactions: readonly Transaction[],
  options: Omit<ReportOptions, 'granularity'>
): TagTotal[] {
  const totals = new Map<string, number>();
  for (const tx of included(transactions, options)) {
    if (tx.kind !== 'expense' || !tx.tags) continue;
    const amount = Math.abs(inBase(tx, options));
    for (const tag of new Set(tx.tags)) {
      totals.set(tag, (totals.get(tag) ?? 0) + amount);
    }
  }
  return [...totals]
    .map(([tag, amount]) => ({ tag, amount: Math.round(amount) }))
    .sort((a, b) => b.amount - a.amount || a.tag.localeCompare(b.tag));
}

export interface NetWorthOptions extends Omit<ReportOptions, 'excludeTags'> {
  /** Net worth today (sum of all account balances in `base`). */
  currentNetWorth: MinorUnits;
  /** The date `currentNetWorth` applies to, normally today. */
  asOf: IsoDate;
}

export interface NetWorthReport {
  buckets: string[];
  /** Net worth at the end of each bucket; null for buckets after `asOf`. */
  values: (MinorUnits | null)[];
}

/**
 * Net worth at the end of each bucket, worked backwards from today's net
 * worth by undoing income and expenses that happened after the bucket.
 *
 * `transactions` must include everything from `range.start` up to `asOf`
 * (not just the range), or the backward walk will be wrong. Transfers are
 * ignored: within one currency they move money without changing net worth.
 */
export function netWorthReport(
  transactions: readonly Transaction[],
  options: NetWorthOptions
): NetWorthReport {
  const buckets = bucketsInRange(options.range, options.granularity);
  const flows = transactions
    .filter((tx) => tx.kind !== 'transfer' && tx.date <= options.asOf)
    .map((tx) => ({ date: tx.date, amount: inBase(tx, options) }));

  const values = buckets.map((key) => {
    const end = bucketEnd(key, options.granularity);
    const startOfBucket = options.granularity === 'day' ? key : `${key}-01`;
    if (startOfBucket > options.asOf) return null;
    if (end >= options.asOf) return options.currentNetWorth;
    const after = flows.reduce(
      (sum, flow) => (flow.date > end ? sum + flow.amount : sum),
      0
    );
    return Math.round(options.currentNetWorth - after);
  });

  return { buckets, values };
}

function included(
  transactions: readonly Transaction[],
  { range, excludeTags = [] }: Pick<ReportOptions, 'range' | 'excludeTags'>
): Transaction[] {
  const excluded = new Set(excludeTags);
  return transactions.filter(
    (tx) =>
      isWithin(tx.date, range) &&
      !(tx.tags ?? []).some((tag) => excluded.has(tag))
  );
}

function inBase(
  tx: Transaction,
  { base, rates = {} }: Pick<ReportOptions, 'base' | 'rates'>
): number {
  return convertToBase(tx.amount, tx.currency, base, rates);
}
