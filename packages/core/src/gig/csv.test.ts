import { describe, expect, it } from 'vitest';
import { expensesToCsv, safeCell, shiftsToCsv, tripsToCsv } from './csv';

describe('CSV export', () => {
  it('writes shifts with plain decimal amounts and miles', () => {
    const csv = shiftsToCsv([
      {
        id: '1',
        date: '2026-03-02',
        platform: 'doordash',
        minutes: 225,
        payCents: 106240,
        tipsCents: 3810,
        milesTenths: 542
      }
    ]);
    expect(csv).toBe(
      'date,platform,minutes,pay,tips,miles\r\n2026-03-02,doordash,225,1062.40,38.10,54.2\r\n'
    );
  });

  it('quotes commas and neutralizes formulas in notes', () => {
    const csv = expensesToCsv([
      {
        id: '1',
        date: '2026-03-02',
        category: 'supplies',
        amountCents: 3899,
        platform: 'instacart',
        note: 'Bags, large'
      },
      {
        id: '2',
        date: '2026-03-03',
        category: 'other',
        amountCents: 100,
        note: '=HYPERLINK("http://evil")'
      }
    ]);
    expect(csv).toContain('2026-03-02,supplies,38.99,instacart,"Bags, large"');
    expect(csv).toContain(
      `2026-03-03,other,1.00,,"'=HYPERLINK(""http://evil"")"`
    );
  });

  it('writes trips', () => {
    expect(
      tripsToCsv([
        { id: '1', date: '2026-03-05', milesTenths: 55, purpose: 'Supply run' }
      ])
    ).toBe('date,miles,purpose\r\n2026-03-05,5.5,Supply run\r\n');
  });

  it.each(['=1+1', '+1', '-1', '@SUM(A1)', '\tx'])(
    'prefixes formula-like cell %j',
    (value) => {
      expect(safeCell(value)).toBe(`'${value}`);
    }
  );
});
