import type { AccountMutation } from '../transactions/transactions';
import type { MinorUnits } from '../money/money';

export type AccountGroup = 'cash' | 'bank' | 'deposit' | 'credit' | 'asset';

export const ACCOUNT_GROUP_LABELS: Readonly<Record<AccountGroup, string>> = {
  cash: 'Cash',
  bank: 'Bank Account',
  deposit: 'Deposit',
  credit: 'Credit',
  asset: 'Asset'
};

export const DEFAULT_ACCOUNT_GROUP: AccountGroup = 'cash';

/** Balance per currency, in minor units: { USD: 10095, JPY: 2200 }. */
export type Balance = Readonly<Record<string, MinorUnits>>;

export interface Account {
  id: string;
  name: string;
  group: AccountGroup;
  currencies: readonly string[];
  balance: Balance;
  onDashboard: boolean;
  archived?: boolean;
}

/**
 * Return a new account with one currency balance changed. Adds the currency
 * to the account if it is new. Never mutates the input.
 *
 * Ported from Money Tracker's mutateBalance.
 */
export function applyMutation(
  account: Account,
  currency: string,
  amount: MinorUnits
): Account {
  return {
    ...account,
    currencies: account.currencies.includes(currency)
      ? account.currencies
      : [...account.currencies, currency],
    balance: {
      ...account.balance,
      [currency]: (account.balance[currency] ?? 0) + amount
    }
  };
}

/** Apply a list of mutations (see accountMutations) to a set of accounts. */
export function applyMutations(
  accounts: ReadonlyMap<string, Account>,
  mutations: readonly AccountMutation[]
): Map<string, Account> {
  const result = new Map(accounts);
  for (const { accountId, currency, amount } of mutations) {
    const account = result.get(accountId);
    if (!account) throw new Error(`Unknown account "${accountId}"`);
    result.set(accountId, applyMutation(account, currency, amount));
  }
  return result;
}
