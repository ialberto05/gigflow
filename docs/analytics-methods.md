# Analytics methods

How every number on the GigFlow dashboard is calculated, and why. All of it lives in [`packages/core`](../packages/core/src), is pure TypeScript with no framework code, and is unit-tested with hand-worked examples.

## Conventions

- **Money** is stored as integer cents and **miles** as integer tenths, so totals never pick up floating-point drift ([ADR 0006](adr/0006-money-and-dates.md)).
- When an amount is split (e.g. a shared expense across apps), the **largest-remainder method** gives whole cents that add up exactly to the original.
- **Weeks** run Monday to Sunday. Dates are calendar dates in California time.

## Earnings and true hourly pay

| Metric                   | Formula                                                                                                                                      |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Earnings (gross)         | app pay + tips                                                                                                                               |
| Profit after expenses    | gross − all expenses                                                                                                                         |
| True hourly pay          | profit ÷ hours online (also shown before expenses)                                                                                           |
| Per app                  | each app's gross − expenses tagged to it − its share of untagged expenses                                                                    |
| Share of shared expenses | split by each app's miles (or by hours, if no miles were logged), since most shared costs are vehicle costs                                  |
| Taxable profit           | gross − IRS standard mileage deduction − non-vehicle expenses (vehicle costs are covered by the mileage rate, so they aren't deducted twice) |

## Income stability

The **coefficient of variation** (CV) of weekly profit is the sample standard deviation divided by the mean.

- It uses only full weeks inside the selected range, because partial weeks at the edges would look like bad weeks.
- Weeks with no shifts are excluded, since they are usually time off rather than low pay.
- At least 4 weeks are needed.

| CV       | Label    |
| -------- | -------- |
| < 0.25   | Steady   |
| 0.25–0.5 | Variable |
| ≥ 0.5    | Volatile |

The CV is used instead of the standard deviation alone because it is unit-free: $100 of swing means something different at $300 a week than at $1,500 a week.

## Best days to work

The average gross per hour for each weekday, over the hours actually worked on that weekday. Averaging per hour stops a day from looking good just because more hours were worked on it.

## Steady paycheck ([ADR 0015](adr/0015-steady-paycheck-and-csv-import.md))

1. **Spendable per week** = profit − gross × the year-to-date tax reserve rate. It uses the last 12 full weeks, and weeks off count as $0.
2. **Paycheck** = the 25th percentile (linear interpolation, like Excel `PERCENTILE.INC`), rounded down to $5. Three weeks in four cover it. A median paycheck would be missed half the time.
3. **Buffer** = the deepest low point of a running balance that adds each week's spendable amount and subtracts the paycheck.

## Tax reserve ([ADR 0011](adr/0011-tax-estimation-model.md))

The year-to-date profit is projected to a full year. On that projection GigFlow computes:

- self-employment tax
- federal income tax, after the half-SE-tax deduction, the standard deduction and the QBI deduction
- California income tax

**Reserve rate** = estimated tax ÷ year-to-date gross: "set aside X% of each payout". The tests check these numbers against an independent implementation with exact decimal arithmetic.

## Prop 22 pay floor ([ADR 0014](adr/0014-prop-22-earnings-check.md))

For each app and week:

**floor** = engaged hours × minimum wage × 120% + engaged miles × per-mile rate

- The floor is compared with pay **without tips**.
- Each shift uses its own year's official rates.
- A higher local minimum wage can be entered in Settings.

## Not built (deliberately deferred)

- **Earnings by hour of day:** needs start times on shifts, and GigFlow currently logs durations only.
- **Expense-ratio trends and a tax-readiness score:** the data is there, but each needs a clear definition validated with users before it gets a number on the dashboard.
- **Product analytics** (usage tracking): none is collected. If added, it would be opt-in and privacy-friendly, and the [privacy page](../apps/web/src/pages/Privacy.tsx) would change first.
