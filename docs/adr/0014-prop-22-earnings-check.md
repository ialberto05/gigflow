# 0014: California Prop 22 earnings check

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

California's Proposition 22 (Business and Professions Code §7453) guarantees app-based drivers a minimum for each earnings period: **120% of the applicable minimum wage for engaged time** plus **a per-mile amount for engaged miles**. Tips don't count toward it. Engaged time runs from accepting a request to completing it, so waiting between orders isn't counted. The apps must top up pay that falls short, but drivers rarely check, because the statement mixes engaged and online time and the rates change every year.

## Decision

- **Inputs:** each shift may carry the engaged minutes and engaged miles from the app's statement. These fields are optional, because not every driver has them or is covered by Prop 22.
  - Migration 0001 adds them as nullable columns with `CHECK` constraints, so engaged time can't exceed time online.
  - The API validates the same rule, so a user sees a clear message instead of a database error.
- **Rates are data, with sources:**

  | Year | Minimum wage | Per mile |
  | ---- | ------------ | -------- |
  | 2025 | $16.50       | $0.36    |
  | 2026 | $16.90       | $0.37    |

  Sources: Department of Industrial Relations (minimum wage) and State Treasurer (per-mile). A year without rates isn't guessed: its shifts are counted as "unchecked".

- **Local minimum wage:** the law uses the _applicable_ minimum wage, which can be a higher city rate. Users may enter one in Settings. The check uses `max(state, local)`, so entering a lower rate can't weaken it.
- **Grouping:** by app and by Monday–Sunday week. Each shift's floor uses its own year's rates, so a week across New Year is right. The floor is summed unrounded and rounded once per period.
- **Result:** for each period, the floor, the pay without tips and the shortfall. The card shows the arithmetic and says "possibly underpaid", not "underpaid".

## Trade-offs

- **Weeks vs. pay periods:** apps define their own earnings periods. GigFlow's Monday–Sunday weeks match most of them but not all, and the card says so.
- **Not legal advice:** the check is an estimate from what the user enters. Some apps (and some workers, such as Instacart in-store shoppers) are treated differently.
- **No automatic import of engaged time:** the apps don't offer a stable public export. CSV import (ADR 0015) lets users bring it in from their own spreadsheets.
