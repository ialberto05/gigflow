import type { Transaction } from '@gigflow/core';

/** Fictional week for a rideshare and delivery driver in Los Angeles. */
export const SAMPLE_WEEK = { start: '2026-03-02', end: '2026-03-08' };

const rows: [string, 'income' | 'expense', number, string][] = [
  ['2026-03-02', 'income', 18450, 'uber'],
  ['2026-03-02', 'expense', -5210, 'gas'],
  ['2026-03-03', 'income', 9625, 'doordash'],
  ['2026-03-04', 'income', 21300, 'uber'],
  ['2026-03-04', 'expense', -1599, 'phone'],
  ['2026-03-05', 'income', 7480, 'doordash'],
  ['2026-03-06', 'income', 26975, 'uber'],
  ['2026-03-06', 'expense', -4875, 'gas'],
  ['2026-03-07', 'income', 15320, 'doordash'],
  ['2026-03-07', 'expense', -1200, 'car wash'],
  ['2026-03-08', 'income', 11040, 'uber']
];

export const SAMPLE_TRANSACTIONS: Transaction[] = rows.map(
  ([date, kind, amount, tag], i) => ({
    id: `sample-${i}`,
    kind,
    date,
    accountId: 'checking',
    currency: 'USD',
    amount,
    tags: [tag]
  })
);
