import { describe, expect, it } from 'vitest';
import { expensesToCsv, shiftsToCsv, tripsToCsv } from './csv';
import { parseExpensesCsv, parseShiftsCsv, parseTripsCsv } from './csvImport';

describe('CSV import', () => {
  it('round-trips what the export writes', () => {
    const shifts = [
      {
        id: 'x',
        date: '2026-03-02',
        platform: 'ubereats' as const,
        minutes: 225,
        payCents: 106240,
        tipsCents: 3810,
        milesTenths: 542
      }
    ];
    expect(parseShiftsCsv(shiftsToCsv(shifts))).toEqual({
      rows: [
        {
          date: '2026-03-02',
          platform: 'ubereats',
          minutes: 225,
          payCents: 106240,
          tipsCents: 3810,
          milesTenths: 542
        }
      ],
      errors: []
    });

    const expenses = [
      {
        id: 'a',
        date: '2026-03-02',
        category: 'other' as const,
        amountCents: 100,
        note: '=HYPERLINK("x")'
      },
      {
        id: 'b',
        date: '2026-03-03',
        category: 'supplies' as const,
        amountCents: 3899,
        platform: 'instacart' as const,
        note: 'Bags, large'
      }
    ];
    expect(parseExpensesCsv(expensesToCsv(expenses)).rows).toEqual([
      {
        date: '2026-03-02',
        category: 'other',
        amountCents: 100,
        platform: undefined,
        note: '=HYPERLINK("x")'
      },
      {
        date: '2026-03-03',
        category: 'supplies',
        amountCents: 3899,
        platform: 'instacart',
        note: 'Bags, large'
      }
    ]);

    expect(
      parseTripsCsv(
        tripsToCsv([
          {
            id: 't',
            date: '2026-03-05',
            milesTenths: 55,
            purpose: 'Supply run'
          }
        ])
      ).rows
    ).toEqual([{ date: '2026-03-05', milesTenths: 55, purpose: 'Supply run' }]);
  });

  it('accepts spreadsheet quirks: byte-order mark, header case, $ and commas, blank lines', () => {
    const text =
      '\uFEFFDate,Platform,Minutes,Pay,Tips,Miles\r\n2026-03-02,doordash,60,"$1,062.40",,\r\n\r\n';
    expect(parseShiftsCsv(text)).toEqual({
      rows: [
        {
          date: '2026-03-02',
          platform: 'doordash',
          minutes: 60,
          payCents: 106240,
          tipsCents: 0,
          milesTenths: 0
        }
      ],
      errors: []
    });
  });

  it('reports every bad row by line and imports nothing', () => {
    const text = [
      'date,platform,minutes,pay,tips,miles',
      '2026-03-02,doordash,60,10.00,,',
      '2026-02-30,doordash,60,10.00,,',
      '2026-03-03,myspace,60,10.00,,',
      '2026-03-04,lyft,0,10.00,,',
      '2026-03-05,lyft,30,ten,,',
      '2026-03-06,lyft,30,5,,1.25'
    ].join('\n');
    const result = parseShiftsCsv(text);
    expect(result.rows).toEqual([]);
    expect(result.errors).toEqual([
      {
        line: 3,
        message: 'date "2026-02-30" must be a real date as YYYY-MM-DD'
      },
      { line: 4, message: expect.stringContaining('platform "myspace"') },
      { line: 5, message: 'minutes must be a whole number from 1 to 1440' },
      { line: 6, message: 'pay "ten" is not an amount like 42.50' },
      {
        line: 7,
        message: 'miles "1.25" must be miles with at most one decimal'
      }
    ]);
  });

  it('explains a wrong file', () => {
    expect(parseTripsCsv('name,email\nMaria,m@example.com').errors).toEqual([
      {
        line: 1,
        message:
          'Missing columns: date, miles, purpose. Expected: date, miles, purpose.'
      }
    ]);
  });

  it('rejects zero-amount expenses and long notes', () => {
    const text = `date,category,amount,platform,note\n2026-03-02,gas,0,,\n2026-03-02,gas,1,,${'x'.repeat(201)}`;
    expect(parseExpensesCsv(text).errors.map((e) => e.line)).toEqual([2, 3]);
  });
});
