import { describe, expect, it } from 'vitest';
import {
  accountMutations,
  type Transaction
} from '../transactions/transactions';
import {
  ACCOUNT_GROUP_LABELS,
  DEFAULT_ACCOUNT_GROUP,
  applyMutation,
  applyMutations,
  type Account
} from './accounts';

const wallet: Account = {
  id: 'A1234',
  name: 'Test',
  group: 'cash',
  currencies: ['USD', 'JPY'],
  balance: { USD: 10095, JPY: 2200 },
  onDashboard: true
};

describe('account groups (ported)', () => {
  it('defaults to cash and has labels', () => {
    expect(DEFAULT_ACCOUNT_GROUP).toBe('cash');
    expect(ACCOUNT_GROUP_LABELS.cash).toBe('Cash');
    expect(ACCOUNT_GROUP_LABELS.bank).toBe('Bank Account');
  });
});

describe('applyMutation (ported from mutateBalance)', () => {
  it('returns a new account and leaves the original untouched', () => {
    const usd = applyMutation(wallet, 'USD', 100);
    const jpy = applyMutation(wallet, 'JPY', -200);
    expect(usd).not.toBe(wallet);
    expect(wallet.balance).toEqual({ USD: 10095, JPY: 2200 });
    expect(usd.balance).toEqual({ USD: 10195, JPY: 2200 });
    expect(jpy.balance).toEqual({ USD: 10095, JPY: 2000 });
  });

  it('adds a currency the account did not hold yet', () => {
    const eur = applyMutation(wallet, 'EUR', 500);
    expect(eur.currencies).toEqual(['USD', 'JPY', 'EUR']);
    expect(eur.balance.EUR).toBe(500);
  });
});

describe('applyMutations', () => {
  it('keeps balances consistent through create, edit and delete', () => {
    const accounts = new Map([['A1234', wallet]]);
    const v1: Transaction = {
      id: 'T1',
      kind: 'expense',
      date: '2026-01-02',
      accountId: 'A1234',
      currency: 'USD',
      amount: -500
    };
    const v2: Transaction = { ...v1, amount: -800 };

    const created = applyMutations(accounts, accountMutations(undefined, v1));
    const edited = applyMutations(created, accountMutations(v1, v2));
    const deleted = applyMutations(edited, accountMutations(v2));

    expect(created.get('A1234')!.balance.USD).toBe(9595);
    expect(edited.get('A1234')!.balance.USD).toBe(9295);
    expect(deleted.get('A1234')!.balance.USD).toBe(10095);
    expect(accounts.get('A1234')).toBe(wallet); // input map untouched
  });

  it('rejects mutations for unknown accounts', () => {
    expect(() =>
      applyMutations(new Map(), [
        { accountId: 'nope', currency: 'USD', amount: 1 }
      ])
    ).toThrow('Unknown account');
  });
});
