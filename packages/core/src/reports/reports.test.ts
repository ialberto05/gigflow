import { describe, expect, it } from 'vitest';
import { monthRange, yearRange } from '../dates/dates';
import type { Transaction } from '../transactions/transactions';
import {
  expenseByTagReport,
  expenseIncomeReport,
  netWorthReport
} from './reports';

let seq = 0;
function tx(
  kind: 'expense' | 'income',
  date: string,
  amount: number,
  tags?: string[],
  currency = 'USD'
): Transaction {
  return {
    id: `T${++seq}`,
    kind,
    date,
    accountId: 'A1',
    currency,
    amount,
    ...(tags ? { tags } : {})
  };
}
const transfer: Transaction = {
  id: 'TX',
  kind: 'transfer',
  date: '2026-02-10',
  accountId: 'A1',
  currency: 'USD',
  amount: 99999,
  linkedAccountId: 'A2',
  linkedCurrency: 'USD',
  linkedAmount: 99999
};

const transactions: Transaction[] = [
  tx('income', '2026-01-05', 250000, ['uber']),
  tx('expense', '2026-01-09', -4550, ['gas']),
  tx('income', '2026-02-02', 180000, ['doordash']),
  tx('expense', '2026-02-14', -12000, ['gas', 'car']),
  tx('expense', '2026-02-20', -5000, ['reimbursed']),
  transfer,
  tx('income', '2025-12-31', 77700) // outside the 2026 range
];

describe('expenseIncomeReport', () => {
  it('sums income and expense per month in positive minor units', () => {
    const report = expenseIncomeReport(transactions, {
      range: yearRange(2026),
      granularity: 'month',
      base: 'USD'
    });
    expect(report.buckets).toHaveLength(12);
    expect(report.buckets[0]).toBe('2026-01');
    expect(report.income.slice(0, 3)).toEqual([250000, 180000, 0]);
    expect(report.expense.slice(0, 3)).toEqual([4550, 17000, 0]);
    expect(report.net.slice(0, 2)).toEqual([245450, 163000]);
  });

  it('drops excluded-tag transactions entirely (regression: legacy reduced income too)', () => {
    const report = expenseIncomeReport(transactions, {
      range: yearRange(2026),
      granularity: 'month',
      base: 'USD',
      excludeTags: ['reimbursed']
    });
    expect(report.income[1]).toBe(180000); // legacy produced 175000 here
    expect(report.expense[1]).toBe(12000);
  });

  it('supports daily buckets', () => {
    const report = expenseIncomeReport(transactions, {
      range: monthRange(2026, 2),
      granularity: 'day',
      base: 'USD'
    });
    expect(report.buckets).toHaveLength(28);
    expect(report.expense[13]).toBe(12000); // Feb 14
  });

  it('converts foreign currencies and rounds once after summing', () => {
    const fx = ['2026-03-01', '2026-03-02', '2026-03-03'].map((d) =>
      tx('expense', d, -1, undefined, 'EUR')
    );
    const report = expenseIncomeReport(fx, {
      range: monthRange(2026, 3),
      granularity: 'month',
      base: 'USD',
      rates: { EUR: 2.5 }
    });
    // each is 0.4 cents: rounding each first would give 0; the exact sum 1.2 rounds to 1
    expect(report.expense).toEqual([1]);
  });
});

describe('expenseByTagReport', () => {
  it('totals expenses per tag, largest first, counting multi-tag expenses in each tag', () => {
    expect(
      expenseByTagReport(transactions, { range: yearRange(2026), base: 'USD' })
    ).toEqual([
      { tag: 'gas', amount: 16550 },
      { tag: 'car', amount: 12000 },
      { tag: 'reimbursed', amount: 5000 }
    ]);
  });

  it('respects excluded tags', () => {
    const totals = expenseByTagReport(transactions, {
      range: yearRange(2026),
      base: 'USD',
      excludeTags: ['car']
    });
    expect(totals.map((t) => t.tag)).toEqual(['reimbursed', 'gas']);
  });
});

describe('netWorthReport', () => {
  const options = {
    range: yearRange(2026),
    granularity: 'month' as const,
    base: 'USD',
    currentNetWorth: 1_000_000,
    asOf: '2026-03-10'
  };

  it('walks backwards from today’s net worth, ignoring transfers', () => {
    const later = [...transactions, tx('expense', '2026-03-05', -20000)];
    const { buckets, values } = netWorthReport(later, options);
    expect(buckets).toHaveLength(12);
    // March contains asOf -> current; Feb end = current - March flows
    expect(values[2]).toBe(1_000_000);
    expect(values[1]).toBe(1_000_000 + 20000);
    // Jan end = Feb end - Feb flows (180000 - 12000 - 5000)
    expect(values[0]).toBe(1_020_000 - 163000);
  });

  it('leaves future buckets empty', () => {
    const { values } = netWorthReport(transactions, options);
    expect(values.slice(3)).toEqual(Array(9).fill(null));
  });
});
