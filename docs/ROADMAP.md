# GigFlow roadmap

Each phase ends with passing tests, a phase report in [`phase-reports/`](phase-reports/), and any new [ADRs](adr/). Phases are merged into `main` through pull requests.

Scope decisions: custom TypeScript API, online-only MVP, U.S. market with California first ([ADR 0004](adr/0004-mvp-scope.md)).

---

## Phase 0: Clean up and rebrand ✅

Remove the original project's services, telemetry and branding. Rebrand to GigFlow. Record baselines for tests, build and `npm audit`. Document decisions. → [Report](phase-reports/phase-0.md)

## Phase 1: Product definition and foundation ✅

Delivered: [product docs](product/), monorepo, `@gigflow/core` with tests, Vite web app, CI, Dependabot, CodeQL. → [Report](phase-reports/phase-1.md)

**Product (PM skills)**

- Problem statement, two or three personas (e.g. a full-time rideshare driver in LA, a part-time delivery worker and student, a freelance designer on Upwork).
- User stories with acceptance criteria. MVP feature list ranked with RICE or MoSCoW.
- Success metrics (e.g. time to log a shift, % of users who set a tax set-aside).
- Competitive scan of existing mileage, tax and budgeting apps for gig workers.

**Engineering**

- npm-workspace monorepo ([ADR 0005](adr/0005-monorepo-tooling.md)): `apps/web`, `packages/core` (and `apps/api` in Phase 2).
- Vite, React, strict TypeScript, ESLint, Prettier.
- Port the domain logic into `packages/core` with its tests: integer-cents money, currency, transactions, accounts, report builders.
- Rewrite the CSV importer. Fix the inherited bugs: module-level state that duplicates data across imports, no quoted-field support, `\r` line endings, and a crash on a trailing transfer row.
- Vitest. CI on currently supported Node LTS versions: lint, typecheck, test with coverage, build, `npm audit`. Add Dependabot and CodeQL.

## Phase 2: Gig-worker MVP ✅

Delivered as a vertical slice through every layer instead of the layered plan below ([ADR 0007](adr/0007-phase-2-vertical-slice.md)): gig records, true profit and hourly pay, federal and California tax reserve, analytics, a Fastify + PostgreSQL API with session auth, the web app with dashboard and taxes screens, a one-click demo, and Docker/Render deployment (the Render blueprint was later removed, [ADR 0017](adr/0017-github-only-portfolio.md)). → [Report](phase-reports/phase-2.md)

Changed from the original plan: scrypt instead of Argon2 ([ADR 0009](adr/0009-authentication-and-security.md)); PGlite instead of Testcontainers for database tests ([ADR 0008](adr/0008-api-and-persistence.md)); plain CSS and our own accessible charts instead of Tailwind, shadcn/ui and Recharts ([ADR 0010](adr/0010-web-app-and-charts.md)).

Still open from the original Phase 2 list: OpenAPI documentation, shared zod schemas between API and web, exchange rates (multi-currency is not needed for the U.S. MVP).

## Phase 3: Security, account controls and polish ✅

Retired the legacy app ([ADR 0012](adr/0012-retire-legacy-app.md)); change password with session rotation, sign out everywhere, account deletion, CSV export and a per-account sign-in throttle ([ADR 0013](adr/0013-account-controls.md)); edit records in place; phone layouts; automated axe accessibility checks. → [Report](phase-reports/phase-3.md)

Not done (needs an email provider): password reset and email verification. Dropped: general accounts and transactions (ADR 0012).

## Phase 4: Gig-worker features ✅

Done in Phase 2: platforms, true hourly rate, mileage log, business expenses, quarterly tax set-aside. Done in Phase 4 ([report](phase-reports/phase-4.md)): California earnings check (Prop 22), steady-paycheck budget with buffer, tax due-date reminder, CSV import. Platform CSV presets were dropped: the apps publish no stable export formats ([ADR 0015](adr/0015-steady-paycheck-and-csv-import.md)).

| Feature                   | Notes                                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Platforms                 | Tag income by source (Uber, Lyft, DoorDash, Instacart, Upwork…). Earnings share and trend per platform.                                                      |
| True hourly rate          | Log shifts and hours: (earnings − expenses) ÷ hours, per platform and per week.                                                                              |
| Mileage log               | Trips with purpose. Deduction at the IRS standard mileage rate for the tax year (config, not code).                                                          |
| Business expenses         | Categories mapped to Schedule C lines. Split business and personal use.                                                                                      |
| Quarterly tax set-aside   | Federal self-employment tax and income-tax estimate, plus California estimated payments, which follow a different schedule from federal. Due-date reminders. |
| California earnings check | For app-based drivers: compare engaged-time earnings with the Proposition 22 guaranteed minimum, using the current official rates.                           |
| Irregular-income budget   | Replaces the inherited "Work in progress" budget page. Baseline income from a rolling median, buffer and emergency-fund goals, "pay yourself a salary".      |
| Platform CSV presets      | Import mappings for common platform earnings exports.                                                                                                        |

All tax rates, thresholds and dates live in a versioned `tax-config` file with source links (IRS, California FTB), so yearly updates are data changes. Every tax screen shows a "not tax advice" notice.

## Phase 5: Testing, performance and launch readiness ✅

[Report](phase-reports/phase-5.md). Done:

- Playwright end-to-end tests in CI, including WCAG 2.2 AA checks with colour contrast in light and dark mode
- Lighthouse 97–100 on every page
- Structured logging with redaction
- Privacy page
- Docker image verified in CI against PostgreSQL 17
- [Deployment guide](DEPLOYMENT.md)
- [Analytics methods](analytics-methods.md)
- README with screenshots, an architecture diagram and the inherited-vs-built summary

Deferred, with reasons in the analytics write-up: earnings by hour of day (needs shift start times), a tax-readiness score, and opt-in product analytics.

GigFlow is intentionally not hosted publicly: it is a GitHub portfolio project that runs locally with one command ([ADR 0017](adr/0017-github-only-portfolio.md)).

## Later (post-MVP)

Offline support, bank connections (e.g. Plaid), receipt OCR, other U.S. states, native-feeling PWA install.
