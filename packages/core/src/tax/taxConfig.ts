import type { MinorUnits } from '../money/money';

/**
 * Tax parameters by year. Every value cites its source so it can be audited
 * and updated each year as a data change, not a code change (ADR 0004).
 * A year that is not listed here is an error: GigFlow never silently reuses
 * another year's numbers.
 *
 * All money values are integer cents. Rates are plain decimals.
 */

export type FilingStatus = 'single' | 'married_joint';

export interface Bracket {
  /** Lower bound of taxable income for this rate, in cents. */
  from: MinorUnits;
  rate: number;
}

export interface TaxYearConfig {
  year: number;
  /** Set while a figure is pending confirmation against the final source. */
  provisional?: string;
  mileageRateTenthCents: number;
  federal: {
    standardDeduction: Record<FilingStatus, MinorUnits>;
    brackets: Record<FilingStatus, Bracket[]>;
    /** Qualified business income deduction rate (IRC §199A). */
    qbiRate: number;
  };
  selfEmployment: {
    /** Share of net profit subject to SE tax (100% - 7.65%). */
    earningsFactor: number;
    socialSecurityRate: number;
    medicareRate: number;
    socialSecurityWageBase: MinorUnits;
    additionalMedicareRate: number;
    additionalMedicareThreshold: Record<FilingStatus, MinorUnits>;
    /** No SE tax is due when net SE earnings are below this. */
    minimumEarnings: MinorUnits;
  };
  california: {
    standardDeduction: Record<FilingStatus, MinorUnits>;
    exemptionCredit: Record<FilingStatus, MinorUnits>;
    brackets: Record<FilingStatus, Bracket[]>;
    /** Behavioral (Mental) Health Services Tax: extra 1% above $1M. */
    mentalHealthRate: number;
    mentalHealthThreshold: MinorUnits;
  };
  /** Due dates for estimated payments and the share of the year's tax due. */
  installments: {
    federal: { due: string; share: number }[];
    california: { due: string; share: number }[];
  };
  sources: Record<string, string>;
}

const $ = (dollars: number): MinorUnits => Math.round(dollars * 100);

/** Builds a bracket list from [lowerBoundDollars, rate] pairs. */
function brackets(rows: [number, number][]): Bracket[] {
  return rows.map(([from, rate]) => ({ from: $(from), rate }));
}

const CA_SINGLE_2026: [number, number][] = [
  [0, 0.01],
  [11_456, 0.02],
  [27_157, 0.04],
  [42_861, 0.06],
  [59_498, 0.08],
  [75_197, 0.093],
  [384_109, 0.103],
  [460_927, 0.113],
  [768_213, 0.123]
];

export const TAX_YEARS: Readonly<Record<number, TaxYearConfig>> = {
  2026: {
    year: 2026,
    provisional:
      'California standard deduction and exemption credit are from the FTB October 2026 announcement as reported by CCH; confirm against the final FTB 2026 rate schedules (published late December 2026).',
    mileageRateTenthCents: 725,
    federal: {
      standardDeduction: { single: $(16_100), married_joint: $(32_200) },
      brackets: {
        single: brackets([
          [0, 0.1],
          [12_400, 0.12],
          [50_400, 0.22],
          [105_700, 0.24],
          [201_775, 0.32],
          [256_225, 0.35],
          [640_600, 0.37]
        ]),
        married_joint: brackets([
          [0, 0.1],
          [24_800, 0.12],
          [100_800, 0.22],
          [211_400, 0.24],
          [403_550, 0.32],
          [512_450, 0.35],
          [768_700, 0.37]
        ])
      },
      qbiRate: 0.2
    },
    selfEmployment: {
      earningsFactor: 0.9235,
      socialSecurityRate: 0.124,
      medicareRate: 0.029,
      socialSecurityWageBase: $(184_500),
      additionalMedicareRate: 0.009,
      additionalMedicareThreshold: {
        single: $(200_000),
        married_joint: $(250_000)
      },
      minimumEarnings: $(400)
    },
    california: {
      standardDeduction: { single: $(5_900), married_joint: $(11_800) },
      exemptionCredit: { single: $(158), married_joint: $(316) },
      brackets: {
        single: brackets(CA_SINGLE_2026),
        // California's joint brackets are exactly twice the single brackets.
        married_joint: brackets(
          CA_SINGLE_2026.map(([from, rate]) => [from * 2, rate])
        )
      },
      mentalHealthRate: 0.01,
      mentalHealthThreshold: $(1_000_000)
    },
    installments: {
      federal: [
        { due: '2026-04-15', share: 0.25 },
        { due: '2026-06-15', share: 0.25 },
        { due: '2026-09-15', share: 0.25 },
        { due: '2027-01-15', share: 0.25 }
      ],
      california: [
        { due: '2026-04-15', share: 0.3 },
        { due: '2026-06-15', share: 0.4 },
        { due: '2026-09-15', share: 0 },
        { due: '2027-01-15', share: 0.3 }
      ]
    },
    sources: {
      federal:
        'IRS IR-2025-103 / Rev. Proc. 2025-32 (2026 brackets and standard deduction)',
      mileage: 'IRS IR-2025-128 / Notice 2026-10 (72.5 cents per mile)',
      socialSecurity: 'SSA 2026 contribution and benefit base ($184,500)',
      selfEmployment: 'IRS Schedule SE instructions (92.35%, 15.3%, $400)',
      california:
        'FTB Tax News, October 2026 (2026 Schedule X); FTB Form 540-ES',
      installments: 'IRS Form 1040-ES; FTB Form 540-ES (30/40/0/30)'
    }
  }
};

export function taxYear(year: number): TaxYearConfig {
  const config = TAX_YEARS[year];
  if (!config) {
    throw new Error(
      `No tax configuration for ${year}. Add it to taxConfig.ts.`
    );
  }
  return config;
}
