# Phase 2 report: the gig-worker MVP

- **Branch:** `phase-2/gig-mvp`
- **Date:** 2026-12-15
- **Goal:** a working, deployable product for the Must features: income tracking for DoorDash, Uber Eats and Instacart, mileage and expenses, true profit, actual hourly earnings, estimated tax reserves, and an analytics dashboard.

![GigFlow dashboard, year to date, with a weekly tooltip open](assets/phase-2-dashboard.png)

## What changed in the plan

The roadmap built in layers (API → general app → gig features → analytics). Phase 2 instead delivers **one vertical slice through every layer** for the Must features, so there is something real to use and review now ([ADR 0007](../adr/0007-phase-2-vertical-slice.md)). The data model is gig-specific: a shift has hours and miles, which a bank-style transaction can't express.

## What was built

### Domain logic: `packages/core` (+29 tests)

| Module                | What it does                                                                                                                                                                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gig/records`         | Platforms (DoorDash, Uber Eats, Instacart, Grubhub, Amazon Flex, Uber, Lyft), expense categories mapped to Schedule C lines, shifts, expenses and trips. Miles are integer tenths, parsed from text without floating point.                                    |
| `gig/profit`          | Gross, cash profit and taxable profit; gross and **true hourly pay**; net per mile; a per-platform breakdown where shared expenses (gas, phone) are allocated by miles with a largest-remainder split, so platform profits add up to the total to the cent.    |
| `tax/taxConfig`       | 2026 federal and California figures with source links: brackets, standard deductions, SE tax, wage base, IRS mileage rate, installment schedules. A new year is a data change.                                                                                 |
| `tax/estimate`        | Schedule SE, half-SE deduction, QBI, federal brackets, California tax with exemption credit; full-year projection; **reserve rate** (share of each payout to set aside); quarterly IRS and FTB installments ([ADR 0011](../adr/0011-tax-estimation-model.md)). |
| `analytics/analytics` | Weekly series (with empty weeks), earnings per hour by weekday, **income volatility** (coefficient of variation of weekly profit, over full weeks only) and expenses by category.                                                                              |

Tax test expectations come from an **independent Python implementation** with exact decimal arithmetic. That comparison found a real bug: a component that was exactly half a cent was stored in floating point as `…4999` and rounded down. The estimator now removes sub-cent float noise before rounding.

### API: `apps/api` (34 tests)

Fastify 5, Drizzle ORM, PostgreSQL ([ADR 0008](../adr/0008-api-and-persistence.md)):

| Endpoint                                           | Purpose                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------- |
| `POST /api/auth/signup`, `login`, `logout`         | Accounts and sessions                                               |
| `POST /api/auth/demo`                              | One-click demo account with a seeded, reproducible year of gig work |
| `GET /api/auth/me`, `PUT /api/profile`             | Current user; filing status                                         |
| `GET/POST/PUT/DELETE /api/{shifts,expenses,trips}` | Records, filtered by date range                                     |
| `GET /api/summary?from&to`                         | Everything the dashboard and taxes screens show, computed by core   |
| `GET /api/health`                                  | Health check                                                        |

- **Tests run against real PostgreSQL** (PGlite, compiled to WebAssembly) with the real migrations: no Docker or test database to set up.
- **Security** ([ADR 0009](../adr/0009-authentication-and-security.md)): scrypt with OWASP parameters; session tokens stored only as SHA-256; `httpOnly`, `SameSite=Lax`, `Secure` cookies; rate-limited auth; identical responses and timing for wrong passwords and unknown emails; Origin check on writes; strict CSP and HSTS.
- **Data isolation** is tested: two users, and neither can list, edit or delete the other's records (404, as if they didn't exist).

### Web app: `apps/web` (18 tests)

React 19, React Router and TanStack Query ([ADR 0010](../adr/0010-web-app-and-charts.md)).

| Screen    | What the user gets                                                                                                                                                         |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard | True hourly pay; earnings, profit after expenses, hours, miles; profit by week; true hourly pay by app; best weekdays; where the money goes; income stability; tax reserve |
| Shifts    | Log app, time, pay, tips and miles; list with hourly pay per shift                                                                                                         |
| Expenses  | Category, amount, optional app, note; explains the standard mileage method                                                                                                 |
| Mileage   | Business trips outside shifts                                                                                                                                              |
| Taxes     | Reserve rate, projected tax split by type, worksheet breakdown, IRS and FTB payment schedule, assumptions, provisional-figure warning, "not tax advice"                    |
| Settings  | Filing status                                                                                                                                                              |

Charts are small React components, not a library. Every mark is a focusable button with an accessible name, tooltips work on keyboard focus as well as hover, and every chart has a "Show as table" view. Series colors were checked with a palette validator (contrast, lightness, color-blind separation) in light and dark mode.

| Taxes                                     | Dark mode                                                    | Phone                                              |
| ----------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------- |
| ![Taxes screen](assets/phase-2-taxes.png) | ![Dashboard in dark mode](assets/phase-2-dashboard-dark.png) | ![Dashboard on a phone](assets/phase-2-mobile.png) |

### Deployment

- **Docker:** two-stage image. The runtime stage has production dependencies only (no compilers, no dev tools) and runs as the unprivileged `node` user.
- **Render blueprint** (`render.yaml`): web service plus managed PostgreSQL; migrations run at startup.
- **CI smoke test:** builds, boots the production bundle, and checks health, the SPA fallback, demo sign-in and the summary endpoint.

## How it was tested

| Check                | Result                                                                                                                                                                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit and integration | 146 tests (core 94, API 34, web 18), all passing                                                                                                                                                                                                |
| Coverage             | 90.4% statements, 80.9% branches                                                                                                                                                                                                                |
| Lint, types, format  | ESLint strict preset, strict TypeScript, Prettier: clean                                                                                                                                                                                        |
| Browser run          | Headless Chrome against the production bundle: demo sign-in, range change, tooltip, taxes, logging a shift, dark mode, 390px phone (no horizontal scroll); no errors in the console apart from the expected 401 of the signed-out session check |
| Production layout    | Runtime-stage install reproduced locally: boots, migrates, serves the app with security headers                                                                                                                                                 |

The browser run caught three layout bugs that unit tests could not: bar widths capped to the same length, a crowded phone navigation bar, and income stability judging partial weeks at the edge of a range. All three are fixed.

## Known limits

- **California 2026 figures** (standard deduction $5,900 / $11,800, exemption credit $158 / $316) come from FTB's October 2026 announcement as reported secondhand. The FTB site blocked automated reads, so they are flagged **provisional** in the app until checked against the final 2026 rate schedules.
- **Not modeled:** the 2025–2028 federal deduction for qualified tips (leaving it out overstates tax, which is the safe direction), the QBI phase-out at high incomes (a warning appears), other income, credits, safe-harbor rules.
- **Not yet built:** password reset and email verification (need an email provider), Prop 22 earnings check, irregular-income budget, platform CSV import, Playwright suite, OpenAPI docs.
- Docker isn't installed on the development machine; the image is verified by reproducing its runtime stage and by CI.

## Talking points for interviews

- **Product judgment:** reordered the roadmap into a vertical slice after weighing what reviewers and users can try; kept scope to the Must features and wrote down what was deferred and why.
- **"True hourly pay":** gig apps advertise gross pay per hour; the real number subtracts gas, phone and supplies. Shared costs are split across apps by miles driven, and the split is exact to the cent.
- **Tax domain:** explain cash profit versus taxable profit under the standard mileage method, why California's installments are 30/40/0/30, and why the reserve rate is tax ÷ gross payouts (it is what you set aside when a payout lands).
- **Verification mindset:** tax expectations from an independent implementation found a half-cent rounding bug; a browser run found three layout bugs.
- **Security trade-offs:** scrypt instead of Argon2 to avoid native builds; server-side sessions instead of JWTs for instant revocation; how the Origin check and `SameSite` stop CSRF; how the login avoids revealing which emails have accounts.
- **Testing without infrastructure:** PGlite gives real PostgreSQL in tests with no Docker.
- **Analytics:** income volatility as a coefficient of variation; why weeks without work and partial weeks are excluded.
