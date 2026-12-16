import type { IsoDate } from '../dates/dates';
import type { MinorUnits } from '../money/money';

/**
 * Sign convention (inherited from Money Tracker and kept for compatibility):
 * - expense: `amount` is negative
 * - income: `amount` is positive
 * - transfer: `amount` is the positive amount leaving `accountId`;
 *   `linkedAmount` is the positive amount arriving in `linkedAccountId`
 *   (they differ when the currencies differ).
 */
export type TransactionKind = 'expense' | 'income' | 'transfer';

interface TransactionBase {
  id: string;
  date: IsoDate;
  accountId: string;
  currency: string;
  amount: MinorUnits;
  tags?: readonly string[];
  note?: string;
}

export interface ExpenseTransaction extends TransactionBase {
  kind: 'expense';
}

export interface IncomeTransaction extends TransactionBase {
  kind: 'income';
}

export interface TransferTransaction extends TransactionBase {
  kind: 'transfer';
  linkedAccountId: string;
  linkedCurrency: string;
  linkedAmount: MinorUnits;
}

export type Transaction =
  ExpenseTransaction | IncomeTransaction | TransferTransaction;

export const TRANSACTION_KIND_LABELS: Readonly<
  Record<TransactionKind, string>
> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer'
};

/** Apply the sign convention to a positive, user-entered amount. */
export function signedAmount(
  kind: TransactionKind,
  absolute: MinorUnits
): MinorUnits {
  const magnitude = Math.abs(absolute);
  return kind === 'expense' ? -magnitude : magnitude;
}

export interface AccountMutation {
  accountId: string;
  currency: string;
  amount: MinorUnits;
}

/**
 * Balance changes needed when a transaction is created (`prev` undefined),
 * removed (`next` undefined) or edited (both set). Editing is modelled as
 * "undo prev, then apply next", which keeps every case consistent.
 *
 * Ported from Money Tracker's getAccountsMutations.
 */
export function accountMutations(
  prev?: Transaction,
  next?: Transaction
): AccountMutation[] {
  return [
    ...(prev ? effectsOf(prev).map(invert) : []),
    ...(next ? effectsOf(next) : [])
  ];
}

function effectsOf(tx: Transaction): AccountMutation[] {
  if (tx.kind !== 'transfer') {
    return [
      { accountId: tx.accountId, currency: tx.currency, amount: tx.amount }
    ];
  }
  if (
    tx.accountId === tx.linkedAccountId &&
    tx.currency === tx.linkedCurrency
  ) {
    return []; // moving money to the same account and currency is a no-op
  }
  const effects: AccountMutation[] = [
    { accountId: tx.accountId, currency: tx.currency, amount: -tx.amount }
  ];
  if (tx.linkedAmount !== 0) {
    effects.push({
      accountId: tx.linkedAccountId,
      currency: tx.linkedCurrency,
      amount: tx.linkedAmount
    });
  }
  return effects;
}

function invert(m: AccountMutation): AccountMutation {
  return { ...m, amount: -m.amount };
}
