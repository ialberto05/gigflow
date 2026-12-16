# Phase 4 report: gig-worker features

- **Branch:** `phase-4/gig-features`
- **Date:** 2026-12-15
- **Goal:** the features that make GigFlow specific to gig work in California: checking pay against Prop 22, turning irregular income into a steady paycheck, reminding users before tax payments, and importing records from spreadsheets.

| Prop 22 check                               | Steady paycheck                                 | Shift form with engaged time                 |
| ------------------------------------------- | ----------------------------------------------- | -------------------------------------------- |
| ![Prop 22 check](assets/phase-4-prop22.png) | ![Steady paycheck](assets/phase-4-paycheck.png) | ![Shift form](assets/phase-4-shift-form.png) |

## What changed

### California pay floor, Prop 22 ([ADR 0014](../adr/0014-prop-22-earnings-check.md))

Drivers can add **engaged time and engaged miles** from their app statements to a shift (an optional, collapsible part of the form). For each app and week, GigFlow compares pay **without tips** to the guaranteed floor:

```
floor = engaged hours × minimum wage × 120%  +  engaged miles × per-mile rate
```

Worked example (also a unit and an API test): 3 h 30 m engaged and 35.5 miles at 2026 rates gives a floor of
`3.5 × $16.90 × 1.2 + 35.5 × $0.37 = $70.98 + $13.135 = $84.12`.
Paid $70 without tips, the week is **$14.12 short**.

- **Rates:** 2025 and 2026 rates come from the Department of Industrial Relations and the State Treasurer, with sources in the code.
- **Local wage:** an optional local minimum wage in Settings can only raise the floor.
- **New Year:** each shift uses its own year's rates, so a week that crosses New Year is computed correctly.
- **Unchecked shifts:** shifts without engaged time are counted and reported, not guessed.
- **Database:** migration `0001` is additive: nullable columns plus `CHECK` constraints (engaged time ≤ time online, wage within range), so it is safe on a live database.

### Steady paycheck ([ADR 0015](../adr/0015-steady-paycheck-and-csv-import.md))

From the last 12 complete weeks, including weeks off:

- **Spendable per week:** profit minus the tax reserve.
- **Suggested paycheck:** the **lower quartile** of spendable weeks, rounded down to $5.
- **Buffer:** the deepest dip of a running balance that pays that amount every week.

The demo account gets **$240 a week with a $53.54 buffer**, against a typical week of $298.59. The median was deliberately not used, because a median paycheck is missed half the time.

### Tax payment reminder

A banner appears on the dashboard when an estimated tax payment (IRS or California FTB) is due **within 30 days**, with the amount and a link to the calculation.

### CSV import ([ADR 0015](../adr/0015-steady-paycheck-and-csv-import.md))

Settings → Your data → Import. It reads GigFlow's own export format, so data round-trips through a spreadsheet, and it is lenient with spreadsheet quirks: a byte-order mark, header case, `$1,062.40`.

The import is **all-or-nothing**:

- Every bad row is listed by its spreadsheet line, and nothing is saved.
- A valid file is saved in one database transaction.

Limits: 5,000 rows, 2 MB, 10 imports a minute.

Platform-specific presets were dropped: the apps don't publish stable export formats, and guessing their columns could silently import wrong numbers.

### Smaller changes

- **User fields:** the fields the API returns for a user are now defined once (`publicUserColumns`) instead of in three places.
- **Profile updates:** now accept partial changes.
- **Demo data:** demo shifts include engaged time, generated from a separate seeded random stream, so every existing demo number stayed the same.
- **Dependency alert:** a dev-only `esbuild` advisory reached through `drizzle-kit` is fixed with an npm override; `npm audit` reports 0.

## Testing

| Check        | Result                                                                                                                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests        | 210 passing (core 117, API 53, web 40), up from 177                                                                                                                                                             |
| Hand-checked | Prop 22 floors (incl. local wage and a week across New Year), percentile interpolation, buffer from the running balance; each with the arithmetic in the test                                                   |
| API tests    | Engaged time > time online rejected; local wage below state minimum rejected; summary flags the $14.12 week; import is user-scoped, saves nothing on one bad row, and round-trips an export with a formula note |
| Browser run  | Demo dashboard shows both new cards; an import with a bad row is rejected with "Line 2: …", then a good file imports; no horizontal scrolling on a 390 px phone; no console errors                              |

## Talking points

- **Reading the law into code:** which parts of Prop 22 are data (rates by year, local wage) and which are logic (120%, engaged time only, tips excluded), and why the app says "possibly underpaid".
- **Choosing a statistic for a decision:** lower quartile vs. median vs. mean for a paycheck, and how the buffer turns variability into a dollar amount.
- **All-or-nothing imports:** validate everything first, report by line, then write in one transaction, so a user never ends up with half a file.
- **Safe migrations:** additive, nullable columns with constraints, so the deploy can't break existing rows.
- **Scope honesty:** dropping platform CSV presets rather than shipping guesses.
