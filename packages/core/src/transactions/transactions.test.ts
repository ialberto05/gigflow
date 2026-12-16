import { describe, expect, it } from 'vitest';
import {
  accountMutations,
  signedAmount,
  type Transaction
} from './transactions';

const DATE = '2017-09-20';
const expense = (amount: number): Transaction => ({
  id: 'T1',
  kind: 'expense',
  date: DATE,
  accountId: 'A1',
  currency: 'USD',
  amount
});
const income = (amount: number): Transaction => ({
  id: 'T1',
  kind: 'income',
  date: DATE,
  accountId: 'A1',
  currency: 'USD',
  amount
});
const transfer = (
  amount: number,
  linkedAmount: number,
  linkedAccountId = 'A2',
  linkedCurrency = 'JPY'
): Transaction => ({
  id: 'T1',
  kind: 'transfer',
  date: DATE,
  accountId: 'A1',
  currency: 'USD',
  amount,
  linkedAccountId,
  linkedAmount,
  linkedCurrency
});

describe('signedAmount', () => {
  it('makes expenses negative and everything else positive', () => {
    expect(signedAmount('expense', 500)).toBe(-500);
    expect(signedAmount('expense', -500)).toBe(-500);
    expect(signedAmount('income', 500)).toBe(500);
    expect(signedAmount('transfer', -500)).toBe(500);
  });
});

describe('accountMutations: create (ported)', () => {
  it('decreases balance for a new expense', () => {
    expect(accountMutations(undefined, expense(-100))).toEqual([
      { accountId: 'A1', currency: 'USD', amount: -100 }
    ]);
  });

  it('increases balance for a new income', () => {
    expect(accountMutations(undefined, income(101))).toEqual([
      { accountId: 'A1', currency: 'USD', amount: 101 }
    ]);
  });

  it('moves money out of the source and into the target for a transfer', () => {
    expect(accountMutations(undefined, transfer(100, 1070))).toEqual([
      { accountId: 'A1', currency: 'USD', amount: -100 },
      { accountId: 'A2', currency: 'JPY', amount: 1070 }
    ]);
  });

  it('does nothing for a transfer to the same account and currency', () => {
    expect(
      accountMutations(undefined, transfer(100, 100, 'A1', 'USD'))
    ).toEqual([]);
  });
});

describe('accountMutations: remove (ported)', () => {
  it('reverses an expense', () => {
    expect(accountMutations(expense(-100))).toEqual([
      { accountId: 'A1', currency: 'USD', amount: 100 }
    ]);
  });

  it('reverses an income', () => {
    expect(accountMutations(income(101))).toEqual([
      { accountId: 'A1', currency: 'USD', amount: -101 }
    ]);
  });

  it('reverses both sides of a transfer', () => {
    expect(accountMutations(transfer(100, 1070))).toEqual([
      { accountId: 'A1', currency: 'USD', amount: 100 },
      { accountId: 'A2', currency: 'JPY', amount: -1070 }
    ]);
  });

  it('does nothing when removing a same-account transfer (new: matches create)', () => {
    expect(accountMutations(transfer(100, 100, 'A1', 'USD'))).toEqual([]);
  });
});

describe('accountMutations: update (ported)', () => {
  it('undoes the old expense and applies the new one', () => {
    expect(accountMutations(expense(-100), expense(-150))).toEqual([
      { accountId: 'A1', currency: 'USD', amount: 100 },
      { accountId: 'A1', currency: 'USD', amount: -150 }
    ]);
  });

  it('undoes the old transfer and applies the new one', () => {
    expect(accountMutations(transfer(100, 1070), transfer(150, 1500))).toEqual([
      { accountId: 'A1', currency: 'USD', amount: 100 },
      { accountId: 'A2', currency: 'JPY', amount: -1070 },
      { accountId: 'A1', currency: 'USD', amount: -150 },
      { accountId: 'A2', currency: 'JPY', amount: 1500 }
    ]);
  });

  it('handles a change of kind (expense edited into income)', () => {
    expect(accountMutations(expense(-100), income(100))).toEqual([
      { accountId: 'A1', currency: 'USD', amount: 100 },
      { accountId: 'A1', currency: 'USD', amount: 100 }
    ]);
  });

  it('returns nothing when there is neither a previous nor a next transaction', () => {
    expect(accountMutations()).toEqual([]);
  });
});
