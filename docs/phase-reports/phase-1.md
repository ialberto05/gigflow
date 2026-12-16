# Phase 1 report: product definition and foundation

- **Branch:** `phase-1/foundation` (based on `phase-0/cleanup-rebrand`)
- **Date:** 2026-12-15
- **Goal:** decide _what_ to build and _why_ (product docs), and lay a modern, tested foundation for building it (monorepo, domain core, web app, CI).

![New web app preview](assets/phase-1-web-preview.png)

## Product work

Everything is in [`docs/product/`](../product/):

- **Problem and personas:** three pains (true take-home pay, tax surprises, irregular income), three personas (a full-time LA rideshare driver, a student delivering part-time, a freelance designer) and jobs-to-be-done.
- **Competitive analysis:** Stride, Everlance, Keeper, Hurdlr, MileIQ, platform dashboards and spreadsheets. GigFlow positions on _decisions_ (net hourly rate, California-aware taxes, Prop 22 check, irregular-income budgeting), not on records or filing.
- **Requirements:** 14 features scored with RICE (computed by script), then cut with MoSCoW. The tax set-aside is a Must despite ranking 8th; the document explains why. User stories with testable acceptance criteria for every Must.
- **Metrics:** north star (weekly active trackers), activation, engagement and retention targets, guardrails, privacy-first instrumentation, and a validation plan (interviews and usability tests) because the personas and estimates are assumptions.

Facts used were checked against primary sources: IRS 2026 mileage rate (72.5¢, Notice 2026-10), California 540-ES installments (30/40/0/30), Prop 22 2026 per-mile rate ($0.37, State Treasurer).

## Engineering work

### Monorepo ([ADR 0005](../adr/0005-monorepo-tooling.md))

| Path            | Contents                                                        |
| --------------- | --------------------------------------------------------------- |
| `packages/core` | `@gigflow/core`: framework-free domain logic, 65 tests          |
| `apps/web`      | `@gigflow/web`: Vite 8, React 19, strict TypeScript, 2 tests    |
| `legacy/`       | Original CRA app, moved with `git mv` (history kept), unchanged |

- npm workspaces instead of pnpm: no global install or admin rights needed.
- TypeScript pinned to 6.0 because `typescript-eslint` doesn't support 7 yet.
- Strict compiler settings, including `noUncheckedIndexedAccess`, which makes array lookups return `T | undefined` and forces real checks.
- ESLint `strict` preset: non-null assertions (`!`) are banned in app code. Lint found 11 issues on first run; all were fixed in code, not by relaxing rules.

### `@gigflow/core`: ported, fixed and rewritten

| Module                                       | Origin    | What changed                                                                                                                  |
| -------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Currency table (150 currencies)              | Ported    | Extracted by script from the legacy source to avoid transcription errors                                                      |
| `parseAmount`, `toMinorUnits`, `formatMoney` | Rewritten | String-based parsing, no floating point; rejects "12abc", "10.999"; accepts "$1,234.56", "(12.50)"                            |
| `convertToBase`                              | Ported    | Clearer parameters; fails loudly on a missing rate                                                                            |
| Calendar dates (`IsoDate`)                   | New       | Replaces timestamps and the module-load UTC offset that shifted dates across DST ([ADR 0006](../adr/0006-money-and-dates.md)) |
| `accountMutations`                           | Ported    | Same results; removing a same-account transfer now matches creating it (no-op)                                                |
| `applyMutation(s)`                           | Ported    | Immutable updates; rejects unknown accounts                                                                                   |
| Reports (expense/income, by tag, net worth)  | Rewritten | Exact cents, ISO bucket keys; **excluded-tag bug fixed**; net worth algorithm documented and tested                           |
| `parseLegacyCsv`                             | Rewritten | Papa Parse; per-row errors with line numbers; **5 legacy bugs fixed**                                                         |

**Bugs fixed, each with a regression test:**

1. **Reports:** a transaction with an excluded tag was subtracted from both the income and expense series, so excluding a $50 expense cut that month's income by $50. A mutation check confirmed the test catches it: reintroducing the old logic fails with `expected 175000 to be 180000`.
2. **CSV:** module-level arrays made a second import in the same session repeat the first import's rows.
3. **CSV:** naive `split(';')` broke quoted fields such as `"Tacos; extra salsa"`.
4. **CSV:** only the first `\` tag separator was converted.
5. **CSV:** a transfer on the last row read past the end of the file and crashed.
6. **CSV:** malformed rows were dropped silently; they are now reported with line numbers.
7. **Dates:** the UTC offset was captured once at load time, which is wrong for dates on the other side of a daylight-saving change.

### `apps/web`

A preview page that runs a sample week for an LA driver through `@gigflow/core`: totals, a daily table and spending by category. It proves the shared package works in a real React build. The full UI is Phase 3.

### CI and security

- **CI:** format check, lint, typecheck, tests with coverage, build, and `npm audit --omit=dev --audit-level=high` on Node 22, 24 and 26. The legacy app's tests run in a separate job.
- **Dependabot:** weekly npm and GitHub Actions updates; dev-tool minor and patch updates grouped.
- **CodeQL:** code scanning on pull requests and weekly.

## Verification

| Check                                                  | Result                                                         |
| ------------------------------------------------------ | -------------------------------------------------------------- |
| Tests                                                  | **67 passed** (core 65, web 2)                                 |
| Coverage (`@gigflow/core` and web)                     | 98% statements, 92% branches, 100% functions, 100% lines       |
| Typecheck (strict)                                     | 0 errors                                                       |
| Lint (`typescript-eslint` strict)                      | 0 problems                                                     |
| Prettier                                               | All files formatted                                            |
| `npm audit` (new workspace)                            | **0 vulnerabilities** (legacy tree: 112)                       |
| Web production build                                   | 233 kB JS (74 kB gzip), 1.9 kB CSS                             |
| Browser smoke test (headless Chrome, production build) | Renders correctly; no console errors                           |
| Legacy app after the move                              | Same results as Phase 0: 184 tests pass, identical bundle hash |

The new bundle isn't comparable with the legacy app's 226 kB yet, because it has far less UI.

## Inherited vs. built

- **Inherited:** the currency table, the sign convention for transactions, the account-mutation rules and their test cases, the CSV file format, and the idea of the three reports.
- **Built in this phase:** all product documents, the monorepo and toolchain, string-based money parsing, the calendar-date model, the rewritten reports and CSV importer, 7 bug fixes with regression tests, the web app, CI, Dependabot, CodeQL and ADRs 0005–0006.

## Known issues and next steps

- Phase 2 needs a decision on whether the API runs `@gigflow/core` from TypeScript source (e.g. with `tsx`) or adds a build step (ADR 0005).
- CSV line numbers count physical lines; a quoted field containing a newline would shift later line numbers. Rare in practice; to revisit with platform presets in Phase 4.
- The sample data and the personas are fictional; the [validation plan](../product/metrics.md#validation-plan) replaces assumptions with interview evidence before Phase 4.

## Interview talking points

- **"How did you decide what to build?"** I wrote a problem statement and personas, analysed the competition, and ranked 14 features with RICE using a script so the scores were reproducible. RICE put the tax set-aside 8th, but it's the core promise, so I made it a Must and wrote down why. Prioritization frameworks inform decisions; they don't make them.
- **"Tell me about a bug you found."** Reading the legacy report code, I noticed excluded expenses were subtracted from income too. I wrote a failing test with the exact expected numbers, fixed it, then deliberately reintroduced the bug to prove the test catches it.
- **"How do you handle money in code?"** Integer cents everywhere, and parsing user input as a string so floating point never touches it. `parseAmount('0.29')` is exactly 29. I reject ambiguous input like `10.999` instead of silently rounding.
- **"Why dates as strings?"** A payout happens on a calendar day, not an instant. ISO strings have no time zone, sort correctly, and match Postgres `date`. The old code shifted dates across daylight-saving changes.
- **"Why didn't you use the newest TypeScript?"** TypeScript 7 is out, but the lint tooling doesn't support it yet. I pinned 6.0, set Dependabot to skip the major version, and recorded when to revisit. Choosing a stable toolchain over the newest one is a trade-off I can explain.
