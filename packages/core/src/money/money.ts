import { CURRENCIES, type CurrencyCode, type CurrencyInfo } from './currencies';

/**
 * Money in GigFlow is always an integer number of minor units (cents for
 * USD). Floating-point dollars never enter calculations: 0.1 + 0.2 !== 0.3
 * in binary floating point, and those errors compound across thousands of
 * transactions. See docs/adr/0006-money-and-dates.md.
 */
export type MinorUnits = number;

export const DEFAULT_CURRENCY: CurrencyCode = 'USD';

export class UnknownCurrencyError extends Error {
  constructor(code: string) {
    super(`Unknown currency code "${code}"`);
    this.name = 'UnknownCurrencyError';
  }
}

export class AmountFormatError extends Error {
  constructor(input: string, reason: string) {
    super(`Invalid amount "${input}": ${reason}`);
    this.name = 'AmountFormatError';
  }
}

export function isCurrencyCode(code: string): code is CurrencyCode {
  return Object.hasOwn(CURRENCIES, code);
}

export function getCurrency(code: string): CurrencyInfo {
  if (!isCurrencyCode(code)) throw new UnknownCurrencyError(code);
  return CURRENCIES[code];
}

/** Smallest representable amount in major units, e.g. 0.01 for USD. */
export function minAmount(code: string): number {
  return 10 ** -getCurrency(code).exp;
}

export interface ParseAmountOptions {
  /** Character used as the decimal point in the input. Default ".". */
  decimalSeparator?: '.' | ',';
}

/**
 * Parse a human-entered amount into integer minor units.
 *
 * Accepts currency symbols, thousands separators, a leading or trailing
 * minus sign, and accounting-style parentheses: "$1,234.56" -> 123456,
 * "(12.50)" -> -1250. Rejects anything ambiguous (more decimals than the
 * currency allows, stray characters) instead of guessing.
 *
 * Parsing is done on the digit string, so no floating-point rounding occurs.
 */
export function parseAmount(
  input: string,
  currency: string = DEFAULT_CURRENCY,
  { decimalSeparator = '.' }: ParseAmountOptions = {}
): MinorUnits {
  const { exp, symbol } = getCurrency(currency);
  let text = input.trim();
  if (text === '') throw new AmountFormatError(input, 'empty');

  let negative = false;
  if (text.startsWith('(') && text.endsWith(')')) {
    negative = true;
    text = text.slice(1, -1).trim();
  }
  for (const marker of [symbol, currency, '$']) {
    text = text.split(marker).join('');
  }
  text = text.trim();
  if (text.startsWith('-')) {
    negative = !negative;
    text = text.slice(1);
  } else if (text.endsWith('-')) {
    negative = !negative;
    text = text.slice(0, -1);
  } else if (text.startsWith('+')) {
    text = text.slice(1);
  }

  const thousands = decimalSeparator === '.' ? /[,\s]/g : /[.\s]/g;
  text = text.trim().replace(thousands, '');
  const [whole = '', fraction = '', ...rest] = text.split(decimalSeparator);

  if (rest.length > 0) {
    throw new AmountFormatError(input, 'more than one decimal separator');
  }
  if (!/^\d*$/.test(whole) || !/^\d*$/.test(fraction)) {
    throw new AmountFormatError(input, 'unexpected characters');
  }
  if (whole === '' && fraction === '') {
    throw new AmountFormatError(input, 'no digits');
  }
  if (fraction.length > exp) {
    throw new AmountFormatError(
      input,
      `${currency} allows at most ${exp} decimal place(s)`
    );
  }

  const minor = Number((whole || '0') + fraction.padEnd(exp, '0'));
  if (!Number.isSafeInteger(minor)) {
    throw new AmountFormatError(input, 'amount is too large');
  }
  return negative && minor !== 0 ? -minor : minor;
}

/**
 * Convert a number of major units (e.g. dollars from a JSON number) into
 * minor units, rounding half away from zero. The exponent-shift trick
 * avoids binary rounding errors: 1.005 * 100 is 100.49999…, but
 * Number("1.005e2") is exactly 100.5.
 */
export function toMinorUnits(major: number, currency: string): MinorUnits {
  if (!Number.isFinite(major)) {
    throw new AmountFormatError(String(major), 'not a finite number');
  }
  const { exp } = getCurrency(currency);
  const shifted = Number(`${Math.abs(major)}e${exp}`);
  const rounded = Math.round(shifted);
  return major < 0 && rounded !== 0 ? -rounded : rounded;
}

/** Minor units to major units, for charts and display only. */
export function toMajorUnits(minor: MinorUnits, currency: string): number {
  return Number(`${minor}e-${getCurrency(currency).exp}`);
}

export interface FormatMoneyOptions {
  locale?: string;
  /** Show the currency symbol. Default true. */
  symbol?: boolean;
  signDisplay?: 'auto' | 'always' | 'exceptZero' | 'never';
}

/** Format minor units for display, e.g. 123456 USD -> "$1,234.56". */
export function formatMoney(
  minor: MinorUnits,
  currency: string,
  {
    locale = 'en-US',
    symbol = true,
    signDisplay = 'auto'
  }: FormatMoneyOptions = {}
): string {
  const { exp } = getCurrency(currency);
  return new Intl.NumberFormat(locale, {
    ...(symbol ? { style: 'currency', currency } : {}),
    minimumFractionDigits: exp,
    maximumFractionDigits: exp,
    signDisplay
  }).format(toMajorUnits(minor, currency));
}

/**
 * Exchange rates relative to a base currency: rates[code] is how many units
 * of `code` one unit of the base buys (base itself is 1).
 */
export type ExchangeRates = Readonly<Record<string, number>>;

/**
 * Convert an amount in `currency` to the base currency's minor units.
 * Returns an unrounded value so that sums do not accumulate rounding error;
 * round once, after aggregating.
 */
export function convertToBase(
  minor: MinorUnits,
  currency: string,
  base: string,
  rates: ExchangeRates
): number {
  if (currency === base) return minor;
  const rate = rates[currency];
  if (rate === undefined || !(rate > 0)) {
    throw new Error(`Missing exchange rate for ${currency} -> ${base}`);
  }
  const expDiff = getCurrency(base).exp - getCurrency(currency).exp;
  return (minor / rate) * 10 ** expDiff;
}
