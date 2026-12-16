import { describe, expect, it } from 'vitest';
import { estimateTax, planTaxes, taxFromBrackets } from './estimate';
import { taxYear } from './taxConfig';

/*
 * Expected values come from an independent reference implementation
 * (Python, exact decimal arithmetic) that follows the Schedule SE, Form 1040
 * and FTB 540 worksheet order. See docs/phase-reports/phase-2.md.
 */
const cases = [
  {
    profit: 40_000_00,
    status: 'single',
    se: 565182,
    qbi: 421482,
    fedTaxable: 1685927,
    fed: 177511,
    ca: 43526,
    total: 786219
  },
  {
    profit: 60_000_00,
    status: 'married_joint',
    se: 847773,
    qbi: 471223,
    fedTaxable: 1884891,
    fed: 188489,
    ca: 33410,
    total: 1069672
  },
  {
    profit: 8_000_00,
    status: 'single',
    se: 113036,
    qbi: 0,
    fedTaxable: 0,
    fed: 0,
    ca: 0,
    total: 113036
  },
  {
    profit: 250_000_00,
    status: 'single',
    se: 2985126,
    qbi: 4382266,
    fedTaxable: 17529065,
    fed: 3466776,
    ca: 1748570,
    total: 8200472
  }
] as const;

describe('estimateTax (2026)', () => {
  it.each(cases)('$profit cents, $status', (c) => {
    const estimate = estimateTax({
      year: 2026,
      filingStatus: c.status,
      profitCents: c.profit
    });
    expect(estimate).toMatchObject({
      selfEmploymentTaxCents: c.se,
      qbiDeductionCents: c.qbi,
      federalTaxableIncomeCents: c.fedTaxable,
      federalIncomeTaxCents: c.fed,
      californiaTaxCents: c.ca,
      totalTaxCents: c.total
    });
  });

  it('charges no SE tax below $400 of net SE earnings', () => {
    expect(
      estimateTax({ year: 2026, filingStatus: 'single', profitCents: 300_00 })
        .totalTaxCents
    ).toBe(0);
  });

  it('treats a loss as zero tax', () => {
    const estimate = estimateTax({
      year: 2026,
      filingStatus: 'single',
      profitCents: -5_000_00
    });
    expect(estimate.totalTaxCents).toBe(0);
    expect(estimate.effectiveRate).toBe(0);
  });

  it('reports the federal marginal rate and the effective rate', () => {
    const estimate = estimateTax({
      year: 2026,
      filingStatus: 'single',
      profitCents: 40_000_00
    });
    expect(estimate.federalMarginalRate).toBe(0.12);
    expect(estimate.effectiveRate).toBeCloseTo(786219 / 4_000_000, 10);
  });

  it('warns when the QBI deduction may be limited and when figures are provisional', () => {
    const high = estimateTax({
      year: 2026,
      filingStatus: 'single',
      profitCents: 250_000_00
    });
    expect(high.warnings.some((w) => w.includes('QBI'))).toBe(true);
    const low = estimateTax({
      year: 2026,
      filingStatus: 'single',
      profitCents: 40_000_00
    });
    expect(low.warnings.some((w) => w.includes('QBI'))).toBe(false);
    expect(low.warnings.some((w) => w.includes('California'))).toBe(true);
  });

  it('refuses years without configuration', () => {
    expect(() =>
      estimateTax({ year: 2019, filingStatus: 'single', profitCents: 1 })
    ).toThrow('No tax configuration for 2019');
  });
});

describe('taxFromBrackets', () => {
  const brackets = taxYear(2026).federal.brackets.single;
  it('applies each rate only to income inside its bracket', () => {
    expect(taxFromBrackets(12_400_00, brackets)).toBeCloseTo(1_240_00, 6);
    expect(taxFromBrackets(50_400_00, brackets)).toBeCloseTo(
      1_240_00 + 4_560_00,
      6
    );
    expect(taxFromBrackets(0, brackets)).toBe(0);
  });

  it('uses California joint brackets that are double the single brackets', () => {
    const ca = taxYear(2026).california.brackets;
    expect(ca.married_joint.map((b) => b.from)).toEqual(
      ca.single.map((b) => b.from * 2)
    );
  });
});

describe('planTaxes', () => {
  it('projects the year, sets a reserve rate and lists the upcoming installments', () => {
    // Halfway point of 2026 (day 181 of 365): $20,000 taxable profit from $26,000 of payouts.
    const plan = planTaxes({
      year: 2026,
      filingStatus: 'single',
      ytdProfitCents: 20_000_00,
      ytdGrossCents: 26_000_00,
      asOf: '2026-06-30'
    });
    expect(plan.projectedProfitCents).toBe(Math.round((20_000_00 * 365) / 181));
    expect(plan.reserveRate).toBeCloseTo(plan.ytdTaxCents / 26_000_00, 10);
    expect(plan.installments.filter((i) => i.isPast).map((i) => i.due)).toEqual(
      ['2026-04-15', '2026-04-15', '2026-06-15', '2026-06-15']
    );
    expect(plan.nextInstallment).toMatchObject({
      authority: 'federal',
      due: '2026-09-15'
    });
    // California's third installment is 0%, so no California entry on Sep 15.
    expect(
      plan.installments
        .filter((i) => i.due === '2026-09-15')
        .map((i) => i.authority)
    ).toEqual(['federal']);
    const federal = plan.installments.filter((i) => i.authority === 'federal');
    const totalFederal =
      plan.projected.totalTaxCents - plan.projected.californiaTaxCents;
    expect(federal.reduce((s, i) => s + i.amountCents, 0)).toBeCloseTo(
      totalFederal,
      -1
    );
  });

  it('has no reserve rate before any earnings', () => {
    const plan = planTaxes({
      year: 2026,
      filingStatus: 'single',
      ytdProfitCents: 0,
      ytdGrossCents: 0,
      asOf: '2026-01-01'
    });
    expect(plan.reserveRate).toBe(0);
    expect(plan.installments).toEqual([]);
    expect(plan.nextInstallment).toBeNull();
  });
});
