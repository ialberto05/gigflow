import { describe, expect, it } from 'vitest';
import { CsvFormatError, parseLegacyCsv } from './legacyCsv';

const HEADER = 'date;account;category;total;currency;description;transfer';

describe('parseLegacyCsv (ported cases)', () => {
  it('rejects a file with the wrong header', () => {
    expect(() => parseLegacyCsv('test;wrong;header')).toThrow(CsvFormatError);
  });

  it('reports rows with missing columns instead of importing them', () => {
    const result = parseLegacyCsv(
      `${HEADER}\r\n19.09.2017;foo;income tag;6000,75\r\n`
    );
    expect(result.transactions).toEqual([]);
    expect(result.errors).toEqual([
      { line: 2, message: 'Expected 7 columns, found 4' }
    ]);
  });

  it('parses income, expense and transfer rows', () => {
    const result = parseLegacyCsv(
      [
        HEADER,
        '19.09.2017;foo;income tag;6000,75;UAH;;',
        '19.09.2017;bar;income tag\\subtag;6000,00;USD;;',
        '19.09.2017;bar;;-101,08;USD;transfer note;baz',
        '19.09.2017;baz;;75,95;EUR;;bar',
        '01.10.2017;bar;expense tag/subtag;-1800;JPY;;'
      ].join('\r\n')
    );

    expect(result.errors).toEqual([]);
    expect(result.transactions).toEqual([
      {
        line: 2,
        kind: 'income',
        account: 'foo',
        amount: 600075,
        currency: 'UAH',
        date: '2017-09-19',
        tags: ['income tag']
      },
      {
        line: 3,
        kind: 'income',
        account: 'bar',
        amount: 600000,
        currency: 'USD',
        date: '2017-09-19',
        tags: ['income tag', 'subtag']
      },
      {
        line: 4,
        kind: 'transfer',
        account: 'bar',
        amount: 10108,
        currency: 'USD',
        date: '2017-09-19',
        tags: [],
        note: 'transfer note',
        linkedAccount: 'baz',
        linkedAmount: 7595,
        linkedCurrency: 'EUR'
      },
      {
        line: 6,
        kind: 'expense',
        account: 'bar',
        amount: -1800,
        currency: 'JPY',
        date: '2017-10-01',
        tags: ['expense tag', 'subtag']
      }
    ]);
    expect(result.accounts).toEqual(
      new Map([
        ['foo', new Set(['UAH'])],
        ['bar', new Set(['USD', 'JPY'])],
        ['baz', new Set(['EUR'])]
      ])
    );
    expect(result.currencies).toEqual(new Set(['UAH', 'USD', 'EUR', 'JPY']));
  });
});

describe('parseLegacyCsv (regressions for legacy bugs)', () => {
  const file = `${HEADER}\n19.09.2017;Wallet;food;-12,50;USD;Lunch;\n`;

  it('does not leak rows between imports', () => {
    parseLegacyCsv(file);
    expect(parseLegacyCsv(file).transactions).toHaveLength(1);
  });

  it('supports quoted fields containing the separator', () => {
    const result = parseLegacyCsv(
      `${HEADER}\n19.09.2017;Wallet;food;-12,50;USD;"Tacos; extra salsa";\n`
    );
    expect(result.transactions[0]?.note).toBe('Tacos; extra salsa');
  });

  it('converts every backslash tag separator, not just the first', () => {
    const result = parseLegacyCsv(
      `${HEADER}\n19.09.2017;Wallet;a\\b\\c;-1,00;USD;;\n`
    );
    expect(result.transactions[0]?.tags).toEqual(['a', 'b', 'c']);
  });

  it('reports a transfer with no target row instead of crashing', () => {
    const result = parseLegacyCsv(`${HEADER}\n19.09.2017;bar;;-10,00;USD;;baz`);
    expect(result.transactions).toEqual([]);
    expect(result.errors).toEqual([
      { line: 2, message: 'Transfer is missing its second (target) row' }
    ]);
  });

  it('reports invalid dates, amounts and currencies with line numbers and keeps valid rows', () => {
    const result = parseLegacyCsv(
      [
        HEADER,
        '31.02.2017;Wallet;;-1,00;USD;;',
        '01.03.2017;Wallet;;abc;USD;;',
        '01.03.2017;Wallet;;-1,00;ZZZ;;',
        '02.03.2017;Wallet;;-1,00;USD;;'
      ].join('\n')
    );
    expect(result.errors.map((e) => e.line)).toEqual([2, 3, 4]);
    expect(result.errors[0]?.message).toContain('Invalid date');
    expect(result.transactions).toHaveLength(1);
    expect(result.accounts).toEqual(new Map([['Wallet', new Set(['USD'])]]));
  });

  it('ignores blank lines and a UTF-8 byte-order mark', () => {
    const result = parseLegacyCsv(
      `\uFEFF${HEADER}\n\n19.09.2017;Wallet;;5,00;USD;;\n\n`
    );
    expect(result.errors).toEqual([]);
    expect(result.transactions).toHaveLength(1);
  });
});
