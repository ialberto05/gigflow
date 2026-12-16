# 0011: Tax reserve estimation model

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

The tax set-aside is a Must feature: gig workers have no withholding, and underpaying leads to a large bill and penalties. The estimate must be explainable, conservative where it simplifies, and easy to update each year.

## Decision

**Scope.** Federal and California tax for a sole proprietor whose only income is gig work, filing single or married jointly, taking the standard deduction.

**Profit.** Taxable profit = earnings − standard mileage deduction − non-vehicle expenses (parking and tolls, phone, supplies, fees). Under the IRS standard mileage method, gas, insurance, repairs and car payments are covered by the per-mile rate and are not deducted again. The dashboard separately shows cash profit (earnings − all expenses), because that is what the worker actually keeps.

**Calculation** (`packages/core/src/tax/estimate.ts`), in worksheet order:

1. Self-employment tax on 92.35% of profit: 12.4% Social Security up to the wage base, 2.9% Medicare, plus 0.9% Additional Medicare above the filing-status threshold. None below $400 of net earnings.
2. Adjusted gross income = profit − half of SE tax.
3. Federal taxable income = AGI − standard deduction − QBI deduction (20% of the lesser of AGI and taxable income before QBI), then the federal brackets.
4. California: AGI − California standard deduction, California brackets (joint brackets are double the single ones), minus the personal exemption credit, plus the 1% Mental Health Services Tax above $1M.

**Planning.** Year-to-date profit is projected to a full year by the share of the year elapsed. The reserve rate is tax on the year-to-date profit ÷ year-to-date earnings: "set aside X% of each payout". Installments follow the official schedules: federal 25% each on Apr 15, Jun 15, Sep 15 and Jan 15; California 30% / 40% / 0% / 30% on the same dates.

**Configuration.** All rates, brackets, thresholds and dates live in `taxConfig.ts`, keyed by year, with source links. A new tax year is a data change. Figures not yet final are marked provisional and surfaced as a warning on the Taxes screen.

**Rounding.** Calculations use exact cents; each tax component is rounded to the cent once, half up.

**Verification.** Expected values in the tests come from an independent Python implementation using exact decimal arithmetic, not from running the TypeScript code.

## Not modeled (shown to the user)

- Other income, credits, itemized deductions.
- The QBI phase-out at high incomes (a warning appears above the threshold).
- The 2025–2028 federal deduction for qualified tips. Leaving it out can overstate federal tax, so the reserve errs on the safe side.
- Safe-harbor rules based on last year's tax.

## Consequences

- The Taxes screen shows the full breakdown, so a user (or an interviewer) can follow every step.
- Supporting another state means adding its config and a state function; the federal part is shared.
