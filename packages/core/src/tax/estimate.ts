import { daysInMonth, parseIsoDate, type IsoDate } from '../dates/dates';
import type { MinorUnits } from '../money/money';
import { taxYear, type Bracket, type FilingStatus } from './taxConfig';

/**
 * Estimated federal and California taxes on gig (self-employment) profit.
 *
 * Simplifying assumptions, shown to users alongside every estimate:
 * - Gig profit is the household's only income (no W-2 wages, no other
 *   deductions or credits); the standard deduction is used.
 * - The QBI deduction uses the simple 20% rule; the phase-outs that apply
 *   at high incomes are not modelled (a warning is returned instead).
 * - The "no tax on tips" deduction is not applied, which can only make the
 *   estimate higher: a conservative choice for a savings target.
 * Not tax advice.
 */

export interface TaxInput {
  year: number;
  filingStatus: FilingStatus;
  /** Annual taxable profit from gig work, in cents (see summarizeProfit). */
  profitCents: MinorUnits;
}

export interface TaxEstimate {
  year: number;
  filingStatus: FilingStatus;
  profitCents: MinorUnits;
  selfEmploymentTaxCents: MinorUnits;
  /** Half of SE tax, deductible from income. */
  seDeductionCents: MinorUnits;
  qbiDeductionCents: MinorUnits;
  federalTaxableIncomeCents: MinorUnits;
  federalIncomeTaxCents: MinorUnits;
  californiaTaxableIncomeCents: MinorUnits;
  californiaTaxCents: MinorUnits;
  totalTaxCents: MinorUnits;
  /** totalTax / profit, 0..1 (0 when there is no profit). */
  effectiveRate: number;
  /** Federal bracket rate that the last dollar of profit falls in. */
  federalMarginalRate: number;
  warnings: string[];
}

export function taxFromBrackets(
  taxableCents: MinorUnits,
  brackets: readonly Bracket[]
): number {
  let tax = 0;
  brackets.forEach((bracket, i) => {
    const next = brackets[i + 1]?.from ?? Infinity;
    if (taxableCents > bracket.from) {
      tax += (Math.min(taxableCents, next) - bracket.from) * bracket.rate;
    }
  });
  return tax;
}

function marginalRate(taxableCents: MinorUnits, brackets: readonly Bracket[]) {
  let rate = brackets[0]?.rate ?? 0;
  for (const bracket of brackets)
    if (taxableCents > bracket.from) rate = bracket.rate;
  return rate;
}

export function estimateTax({
  year,
  filingStatus,
  profitCents
}: TaxInput): TaxEstimate {
  const config = taxYear(year);
  const se = config.selfEmployment;
  const warnings: string[] = [];
  const profit = Math.max(0, profitCents);

  // 1. Self-employment tax (Schedule SE)
  const seEarnings = profit * se.earningsFactor;
  let seTax = 0;
  if (seEarnings >= se.minimumEarnings) {
    seTax =
      Math.min(seEarnings, se.socialSecurityWageBase) * se.socialSecurityRate +
      seEarnings * se.medicareRate;
  }
  const seDeduction = seTax / 2;
  const additionalMedicare =
    Math.max(0, seEarnings - se.additionalMedicareThreshold[filingStatus]) *
    se.additionalMedicareRate;

  // 2. Federal income tax
  const agi = profit - seDeduction;
  const beforeQbi = Math.max(
    0,
    agi - config.federal.standardDeduction[filingStatus]
  );
  const qbi = config.federal.qbiRate * Math.min(Math.max(0, agi), beforeQbi);
  const federalTaxable = Math.max(0, beforeQbi - qbi);
  const federalBrackets = config.federal.brackets[filingStatus];
  const federalIncomeTax = taxFromBrackets(federalTaxable, federalBrackets);
  const qbiPhaseInStart = federalBrackets.find((b) => b.rate === 0.32)?.from;
  if (qbiPhaseInStart !== undefined && beforeQbi > qbiPhaseInStart) {
    warnings.push(
      'At this income the QBI deduction may be limited; the estimate may be too low.'
    );
  }

  // 3. California income tax (no QBI deduction in California)
  const ca = config.california;
  const caTaxable = Math.max(0, agi - ca.standardDeduction[filingStatus]);
  const caBeforeCredits = taxFromBrackets(caTaxable, ca.brackets[filingStatus]);
  const caTax =
    Math.max(0, caBeforeCredits - ca.exemptionCredit[filingStatus]) +
    Math.max(0, caTaxable - ca.mentalHealthThreshold) * ca.mentalHealthRate;

  if (config.provisional) warnings.push(config.provisional);

  // Round to whole cents, half up. Removing float noise far below a cent
  // first stops exact half-cents (e.g. 2957337.5 stored as 2957337.4999…)
  // from rounding the wrong way.
  const r = (cents: number) => Math.round(Number(cents.toFixed(6)));
  const totalTax =
    r(seTax) + r(additionalMedicare) + r(federalIncomeTax) + r(caTax);
  return {
    year,
    filingStatus,
    profitCents,
    selfEmploymentTaxCents: r(seTax) + r(additionalMedicare),
    seDeductionCents: r(seDeduction),
    qbiDeductionCents: r(qbi),
    federalTaxableIncomeCents: r(federalTaxable),
    federalIncomeTaxCents: r(federalIncomeTax),
    californiaTaxableIncomeCents: r(caTaxable),
    californiaTaxCents: r(caTax),
    totalTaxCents: totalTax,
    effectiveRate: profit > 0 ? totalTax / profit : 0,
    federalMarginalRate: marginalRate(federalTaxable, federalBrackets),
    warnings
  };
}

/** Day of the year (1-based) for an ISO date. */
function dayOfYear(date: IsoDate): number {
  const { year, month, day } = parseIsoDate(date);
  let days = day;
  for (let m = 1; m < month; m++) days += daysInMonth(year, m);
  return days;
}

export interface TaxPlanInput {
  year: number;
  filingStatus: FilingStatus;
  /** Taxable profit from Jan 1 through `asOf`. */
  ytdProfitCents: MinorUnits;
  /** Gross earnings (payouts) from Jan 1 through `asOf`. */
  ytdGrossCents: MinorUnits;
  asOf: IsoDate;
}

export interface Installment {
  authority: 'federal' | 'california';
  due: IsoDate;
  amountCents: MinorUnits;
  isPast: boolean;
}

export interface TaxPlan {
  /** Full-year profit projected from the pace so far. */
  projectedProfitCents: MinorUnits;
  projected: TaxEstimate;
  /** Tax on the profit already earned this year. */
  ytdTaxCents: MinorUnits;
  /** Share of each payout to set aside, 0..1. */
  reserveRate: number;
  installments: Installment[];
  nextInstallment: Installment | null;
}

/**
 * Turn year-to-date numbers into a savings plan: projected annual tax, a
 * "set aside X% of every payout" rate, and the quarterly payment schedule.
 */
export function planTaxes(input: TaxPlanInput): TaxPlan {
  const { year, filingStatus, ytdProfitCents, ytdGrossCents, asOf } = input;
  const config = taxYear(year);
  const elapsed = Math.min(dayOfYear(asOf), dayOfYear(`${year}-12-31`));
  const projectedProfit = Math.round(
    (ytdProfitCents * dayOfYear(`${year}-12-31`)) / elapsed
  );
  const projected = estimateTax({
    year,
    filingStatus,
    profitCents: projectedProfit
  });
  const ytd = estimateTax({ year, filingStatus, profitCents: ytdProfitCents });

  // Federal share = everything except California tax.
  const federalTotal = projected.totalTaxCents - projected.californiaTaxCents;
  const installments: Installment[] = [
    ...config.installments.federal.map((i) => ({
      authority: 'federal' as const,
      due: i.due,
      amountCents: Math.round(federalTotal * i.share),
      isPast: i.due < asOf
    })),
    ...config.installments.california.map((i) => ({
      authority: 'california' as const,
      due: i.due,
      amountCents: Math.round(projected.californiaTaxCents * i.share),
      isPast: i.due < asOf
    }))
  ]
    .filter((i) => i.amountCents > 0)
    .sort(
      (a, b) =>
        a.due.localeCompare(b.due) || a.authority.localeCompare(b.authority)
    );

  return {
    projectedProfitCents: projectedProfit,
    projected,
    ytdTaxCents: ytd.totalTaxCents,
    reserveRate: ytdGrossCents > 0 ? ytd.totalTaxCents / ytdGrossCents : 0,
    installments,
    nextInstallment: installments.find((i) => !i.isPast) ?? null
  };
}
