import { describe, expect, it } from 'vitest';
import {
  AmountFormatError,
  UnknownCurrencyError,
  convertToBase,
  formatMoney,
  getCurrency,
  minAmount,
  parseAmount,
  toMajorUnits,
  toMinorUnits
} from './money';

describe('currency data (ported)', () => {
  it('knows currency names and minor-unit exponents', () => {
    expect(getCurrency('USD').name).toBe('US Dollar');
    expect(minAmount('USD')).toBe(0.01);
    expect(minAmount('JPY')).toBe(1);
    expect(minAmount('KWD')).toBe(0.001);
  });

  it('rejects unknown currency codes', () => {
    expect(() => getCurrency('XXX')).toThrow(UnknownCurrencyError);
    expect(() => getCurrency('toString')).toThrow(UnknownCurrencyError);
  });
});

describe('parseAmount', () => {
  it('converts to minor units (ported cases)', () => {
    expect(parseAmount('10.99', 'USD')).toBe(1099);
    expect(parseAmount('9.50', 'USD')).toBe(950);
    expect(parseAmount('199', 'JPY')).toBe(199);
    expect(parseAmount('1.5', 'KWD')).toBe(1500);
  });

  it('never goes through floating point', () => {
    // parseFloat-based code gets these wrong: 1.005*100 = 100.49999…, 0.29*100 = 28.999…
    expect(parseAmount('0.29')).toBe(29);
    expect(parseAmount('1.10')).toBe(110);
    expect(parseAmount('4.35')).toBe(435);
    expect(parseAmount('90071992547409.91')).toBe(9007199254740991);
  });

  it('accepts common human formats', () => {
    expect(parseAmount('$1,234.56')).toBe(123456);
    expect(parseAmount('  -$12.5 ')).toBe(-1250);
    expect(parseAmount('$-12.50')).toBe(-1250);
    expect(parseAmount('(12.50)')).toBe(-1250);
    expect(parseAmount('12.50-')).toBe(-1250);
    expect(parseAmount('+3')).toBe(300);
    expect(parseAmount('.75')).toBe(75);
    expect(parseAmount('5.')).toBe(500);
    expect(parseAmount('-0')).toBe(0);
    expect(Object.is(parseAmount('-0'), -0)).toBe(false);
  });

  it('supports comma as the decimal separator', () => {
    expect(parseAmount('6000,75', 'UAH', { decimalSeparator: ',' })).toBe(
      600075
    );
    expect(parseAmount('1.234,5', 'EUR', { decimalSeparator: ',' })).toBe(
      123450
    );
  });

  it.each([
    ['', 'empty'],
    ['abc', 'unexpected'],
    ['12abc', 'unexpected'],
    ['1.2.3', 'more than one'],
    ['10.999', 'at most 2'],
    ['-', 'no digits'],
    ['1e5', 'unexpected'],
    ['99999999999999999', 'too large']
  ])('rejects %j', (input, reason) => {
    expect(() => parseAmount(input)).toThrow(AmountFormatError);
    expect(() => parseAmount(input)).toThrow(reason);
  });

  it('rejects fractional yen', () => {
    expect(() => parseAmount('1.5', 'JPY')).toThrow('at most 0');
  });
});

describe('toMinorUnits / toMajorUnits', () => {
  it('rounds half away from zero without binary errors', () => {
    expect(toMinorUnits(10.99, 'USD')).toBe(1099);
    expect(toMinorUnits(1.005, 'USD')).toBe(101);
    expect(toMinorUnits(-1.005, 'USD')).toBe(-101);
    expect(toMinorUnits(0.1 + 0.2, 'USD')).toBe(30);
  });

  it('rejects non-finite numbers', () => {
    expect(() => toMinorUnits(Number.NaN, 'USD')).toThrow(AmountFormatError);
  });

  it('converts back to major units (ported cases)', () => {
    expect(toMajorUnits(1099, 'USD')).toBe(10.99);
    expect(toMajorUnits(100099, 'USD')).toBe(1000.99);
    expect(toMajorUnits(199, 'JPY')).toBe(199);
    expect(toMajorUnits(1550, 'KWD')).toBe(1.55);
  });
});

describe('formatMoney', () => {
  it('formats with symbol and exponent-aware decimals', () => {
    expect(formatMoney(123456, 'USD')).toBe('$1,234.56');
    expect(formatMoney(-950, 'USD')).toBe('-$9.50');
    expect(formatMoney(199, 'JPY')).toBe('¥199');
    expect(formatMoney(1550, 'KWD', { symbol: false })).toBe('1.550');
    expect(formatMoney(100099, 'USD', { symbol: false })).toBe('1,000.99');
    expect(formatMoney(500, 'USD', { signDisplay: 'always' })).toBe('+$5.00');
  });
});

describe('convertToBase', () => {
  const rates = { USD: 1, EUR: 0.5, JPY: 150 };

  it('returns same-currency amounts unchanged', () => {
    expect(convertToBase(1234, 'USD', 'USD', {})).toBe(1234);
  });

  it('divides by the rate and adjusts for minor-unit exponents', () => {
    expect(convertToBase(1000, 'EUR', 'USD', rates)).toBe(2000); // €10 -> $20
    expect(convertToBase(1500, 'JPY', 'USD', rates)).toBe(1000); // ¥1500 -> $10.00
  });

  it('fails loudly when a rate is missing', () => {
    expect(() => convertToBase(100, 'GBP', 'USD', rates)).toThrow(
      'Missing exchange rate'
    );
  });
});
