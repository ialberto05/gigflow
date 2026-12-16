# 0006: Money as integer minor units; dates as ISO calendar strings

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

Money Tracker stored amounts as integer cents (good), but parsed user input with `parseFloat`, and stored dates as millisecond timestamps converted with an offset captured when the module loaded. That offset is wrong for any date on the other side of a daylight-saving change, so transactions near midnight could land on the wrong day.

## Decision

**Money**

- Every amount is an integer number of the currency's minor unit (`MinorUnits`), with the exponent taken from the currency table (USD 2, JPY 0, KWD 3).
- User input is parsed as a **string of digits** (`parseAmount`), never through floating point. Ambiguous input is rejected, not guessed: too many decimals, stray characters, more than one decimal separator.
- Numbers from external sources go through `toMinorUnits`, which rounds half away from zero using an exponent shift to avoid binary rounding errors.
- Aggregations convert currencies unrounded and **round once at the end**, so sums don't accumulate per-row rounding.
- Display formatting uses `Intl.NumberFormat`; rounding for charts is the UI's job, never the domain's.

**Dates**

- A transaction date is a calendar day stored as `YYYY-MM-DD` (`IsoDate`). It has no time zone, sorts correctly as a string, and maps to PostgreSQL's `date` type.
- "Today" is computed in the **user's** time zone (`todayIso(timeZone)`), defaulting to `America/Los_Angeles` for the California MVP.
- Date arithmetic uses UTC internally, which has no DST transitions.

## Consequences

- The class of bugs where "$0.10 + $0.20 ≠ $0.30", and dates shifting by a day, cannot occur in domain code. Both are covered by tests (e.g. `parseAmount('0.29') === 29`, adding days across the March DST change).
- The API (Phase 2) will use the same representations in JSON and the database: integer columns for money, `date` columns for dates.
- Display code must always format via `formatMoney`; showing a raw number is a visible bug, which makes it easy to catch.
