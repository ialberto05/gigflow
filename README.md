# GigFlow

[![CI](https://github.com/ialberto05/gigflow/actions/workflows/ci.yaml/badge.svg)](https://github.com/ialberto05/gigflow/actions/workflows/ci.yaml)
[![CodeQL](https://github.com/ialberto05/gigflow/actions/workflows/codeql.yml/badge.svg)](https://github.com/ialberto05/gigflow/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Know what you really earn.** GigFlow is a financial app for gig workers who drive and deliver across several apps (DoorDash, Uber Eats, Instacart, Lyft and more). It shows:

- your true hourly pay after costs
- how much to set aside for federal and California taxes
- a steady weekly paycheck you can count on
- whether an app paid you less than California's Prop 22 minimum

![GigFlow dashboard](docs/screenshots/dashboard-light.png)

> GigFlow is a portfolio project by **Alberto Estrada**, built on the open-source [Money Tracker](https://github.com/ayastreb/money-tracker) by Anatoliy Yastreb (MIT). Tax and Prop 22 figures are planning estimates, not tax or legal advice.

## Why

Gig income is irregular, spread across apps and taxed differently from a paycheck. No employer withholds tax, mileage is deductible, and a "$25/hour" offer can be much less after gas and wear. Budgeting apps assume a steady salary. GigFlow answers the questions gig workers actually have:

| Question                                  | GigFlow feature                                                                                                                         |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Which app actually pays best?             | **True hourly pay** per app, after each app's share of expenses                                                                         |
| How much do I owe in taxes?               | **Tax reserve**: "set aside 9% of each payout", plus the IRS and California payment schedule and a reminder 30 days before each payment |
| How much can I safely spend each week?    | **Steady paycheck**: covered in about three weeks out of four, plus the buffer for the rest                                             |
| Did the app pay me what the law requires? | **Prop 22 check**: pay without tips vs. 120% of minimum wage for engaged time plus the per-mile rate                                    |
| When should I work?                       | **Best days to work**, weekly profit trend, income stability                                                                            |
| Can I get my data out?                    | **CSV export and import**, account deletion, sign-out everywhere                                                                        |

Try it without signing up: choose **Try the demo** for an account seeded with realistic data, from January 1 or covering at least the last 12 weeks.

## Screenshots

| Dark mode                                                    | Phone                                                         | Prop 22 check                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------- | --------------------------------------------- |
| ![Dashboard, dark mode](docs/screenshots/dashboard-dark.png) | ![Dashboard on a phone](docs/screenshots/phone-dashboard.png) | ![Prop 22 check](docs/screenshots/prop22.png) |

| Taxes                                   | Shifts on a phone                                       | Sign in                                  |
| --------------------------------------- | ------------------------------------------------------- | ---------------------------------------- |
| ![Tax plan](docs/screenshots/taxes.png) | ![Shifts on a phone](docs/screenshots/phone-shifts.png) | ![Sign in](docs/screenshots/sign-in.png) |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    Web["apps/web<br/>React 19 · React Router · TanStack Query<br/>accessible SVG charts"]
  end
  subgraph Container["One container (Docker)"]
    API["apps/api<br/>Fastify 5 · zod · Drizzle ORM<br/>sessions · rate limits · CSP"]
    Static["Built web app<br/>Brotli/gzip, immutable caching"]
  end
  Core["packages/core<br/>money · dates · profit · tax model<br/>analytics · Prop 22 · paycheck · CSV"]
  DB[("PostgreSQL<br/>PGlite in dev and tests")]

  Web -- "same-origin /api, session cookie" --> API
  API -- serves --> Static
  API --> DB
  Web -. imports .-> Core
  API -. imports .-> Core
```

- **`packages/core`:** every calculation, as pure TypeScript with no framework code. Money is integer cents, so totals are exact. The API and the web app share it.
- **`apps/api`:** owner-scoped records, the dashboard summary, auth and data export/import. Migrations run at startup.
- **`apps/web`:** a responsive single-page app with light and dark themes.
- **`e2e`:** Playwright tests against the production bundle.

Design decisions are recorded in [16 ADRs](docs/adr/). Every formula is explained in [analytics methods](docs/analytics-methods.md).

## Quality

| Area          | Evidence                                                                                                                                                                                                                                           |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests         | 217 unit and API tests (Vitest; the API tests run against real PostgreSQL via PGlite). Tax math is checked against an independent decimal implementation.                                                                                          |
| End-to-end    | Playwright: sign-up through editing a shift, the demo, CSV import errors, phone layout. Runs in CI on every pull request.                                                                                                                          |
| Accessibility | axe WCAG 2.2 AA with colour contrast on every page, light and dark. Charts have table views and keyboard tooltips.                                                                                                                                 |
| Performance   | Lighthouse 97–100 on mobile and desktop; 96 KiB of compressed JavaScript; no layout shift                                                                                                                                                          |
| Security      | scrypt password hashing, hashed session tokens, `HttpOnly` `Secure` `SameSite` cookies, CSP and HSTS, origin checks, per-IP and per-account rate limits, CSV formula-injection guard, log redaction. CodeQL, Dependabot and `npm audit` run in CI. |
| Delivery      | CI on Node 22, 24 and 26; the Docker image is built and run against PostgreSQL 17 on every pull request                                                                                                                                            |

## Run it locally

Requires Node.js 22.12+ and npm. No database setup is needed: development and tests use embedded PostgreSQL.

```bash
npm ci                       # install every workspace
npm run dev:api              # API on http://127.0.0.1:3000
npm run dev                  # web app on http://localhost:5173 (second terminal)

npm run check                # format, lint, typecheck, unit and API tests
npm run test:e2e             # build, then Playwright (PW_CHANNEL=chrome uses installed Chrome)
npm run build && npm start   # production build, served by the API on :3000
```

Configuration is optional locally; see [`apps/api/.env.example`](apps/api/.env.example).

## Deploy

One container plus PostgreSQL, on free tiers. The [**deployment guide**](docs/DEPLOYMENT.md) covers the Render blueprint, any Docker host, every environment variable, the security checklist and the free-tier limits.

## Inherited vs. built

GigFlow is a fork of Money Tracker (2017: Create React App, PouchDB/CouchDB, multi-currency personal finance). The original history is preserved, and the tag [`money-tracker-final`](https://github.com/ialberto05/gigflow/tree/money-tracker-final) marks the last commit with the original app.

| Inherited from Money Tracker                                   | Built for GigFlow                                                                                                  |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| The income and expense tracker concept                         | Gig-worker product definition: personas, requirements, metrics ([docs/product](docs/product/))                     |
| Integer-cents money model and its tests (ported to TypeScript) | TypeScript monorepo, Fastify API, PostgreSQL schema and migrations, session auth                                   |
| CSV import/export concept                                      | Federal + California tax model, Prop 22 check, steady paycheck, analytics                                          |
| MIT license and commit history                                 | New React UI, accessible charts, dark mode, phone layout, demo mode, privacy page, CI/CD, Docker, end-to-end tests |

## Case study

- **Problem:** gig workers see gross payouts, not profit, and many under-save for quarterly taxes.
- **Approach:** I started from a working open-source tracker. Its stack (Create React App, an unmaintained sync database, 185 open security alerts) couldn't be upgraded safely, so I rebuilt it as a typed monorepo and kept the attribution and history ([ADR 0003](docs/adr/0003-rebuild-instead-of-upgrade.md)). It was delivered in five phases, each a pull request with green CI and a written [report](docs/phase-reports/).
- **Product decisions:**
  - A lower-quartile paycheck instead of a median, which is missed half the time.
  - The Prop 22 card says "possibly underpaid", with the arithmetic shown.
  - Platform CSV presets were dropped rather than built on guessed formats.
- **Results:** in the demo's last four weeks, true pay is **$16.17/hr after expenses vs. $24.48/hr gross**, which is the gap the product exists to show. Lighthouse scores 97–100, and there are 0 open security alerts.

## Documentation

- [Product definition](docs/product/) · [Roadmap](docs/ROADMAP.md) · [Phase reports](docs/phase-reports/)
- [Architecture decision records](docs/adr/) · [Analytics methods](docs/analytics-methods.md) · [Deployment](docs/DEPLOYMENT.md)

## Attribution and license

GigFlow began as a fork of [**Money Tracker**](https://github.com/ayastreb/money-tracker) by **Anatoliy Yastreb**, released under the MIT License. The original copyright notice is retained. GigFlow's modifications, gig-worker features, architecture and documentation are © 2026 **Alberto Estrada**, under the same license; see [LICENSE](LICENSE).

GigFlow is not affiliated with or endorsed by the original author or by any gig platform named here.
