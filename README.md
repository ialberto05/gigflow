# GigFlow

**Financial management for gig workers.** GigFlow helps independent workers who earn across several platforms (rideshare, delivery, freelance marketplaces) see what they really earn, track deductible expenses and mileage, and set aside enough for quarterly taxes. The MVP focuses on workers in the United States, starting with California.

> **Status: Phases 0–4 of 5 complete.** Log shifts, expenses and mileage; see your true hourly pay, profit after expenses, analytics, a federal + California tax reserve, a steady weekly paycheck and a California Prop 22 pay check. Try it in one click with the demo account. See the [roadmap](docs/ROADMAP.md) and the [Phase 4 report](docs/phase-reports/phase-4.md).

![GigFlow dashboard](docs/phase-reports/assets/phase-2-dashboard.png)

## Why GigFlow

Gig income is irregular, spread across platforms and taxed differently from a paycheck: no employer withholds tax, and expenses such as mileage are deductible. Most budgeting apps assume a steady salary. GigFlow is designed around:

- **Earnings by platform** ✅ DoorDash, Uber Eats, Instacart and more: which apps actually pay best, after expenses.
- **True hourly pay** ✅ (earnings − expenses) ÷ hours, overall, per app and per week.
- **Mileage and expense tracking** ✅ Categories mapped to Schedule C, IRS standard mileage deduction.
- **Tax reserve** ✅ Federal and California estimate, "set aside X% of each payout", the quarterly IRS and FTB payment schedule, and a reminder 30 days before each payment.
- **Analytics** ✅ Weekly profit, best days to work, where the money goes, income stability.
- **Steady paycheck** ✅ A weekly amount you can count on in about three weeks out of four, and the buffer to cover the rest.
- **California Prop 22 check** ✅ Flags weeks where an app paid less than the guaranteed minimum for engaged time and miles.
- **Your data** ✅ CSV export and all-or-nothing CSV import, password change, sign out everywhere, account deletion.

GigFlow is a portfolio project, not tax advice.

## Repository layout

| Path            | What it is                                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `packages/core` | Framework-free TypeScript: money, dates, gig records, profit and hourly pay, tax estimator, analytics. Shared by API and web. |
| `apps/api`      | Fastify API: session auth, PostgreSQL via Drizzle (PGlite locally and in tests), records and dashboard summary.               |
| `apps/web`      | The GigFlow web app (Vite, React, React Router, TanStack Query).                                                              |
| `docs/`         | [Product definition](docs/product/), [roadmap](docs/ROADMAP.md), [ADRs](docs/adr/), [phase reports](docs/phase-reports/).     |

## Running locally

Requires Node.js 22.12+ and npm.

```bash
npm ci                  # installs every workspace
npm run dev:api         # API at http://127.0.0.1:3000 (embedded PostgreSQL, no setup)
npm run dev             # web app at http://localhost:5173 (proxies /api), in a second terminal
npm test                # all tests (Vitest), including API tests against PostgreSQL
npm run check           # format, lint, typecheck and tests: what CI runs
npm run build && npm start   # production build, served by the API at http://127.0.0.1:3000
```

Open the web app and choose **Try the demo** for a seeded account. Configuration is optional; see [`apps/api/.env.example`](apps/api/.env.example).

### Deploying

The repository includes a [`Dockerfile`](Dockerfile) (one container serving the API and the web app) and a [Render blueprint](render.yaml) that also creates the PostgreSQL database. Set `DATABASE_URL` for any other host; migrations run at startup.

## Documentation

- [Product definition](docs/product/): personas, competitive analysis, prioritized requirements, success metrics
- [Roadmap](docs/ROADMAP.md)
- [Architecture decision records](docs/adr/)
- [Phase reports](docs/phase-reports/)
- How the tax reserve is calculated: [ADR 0011](docs/adr/0011-tax-estimation-model.md)

## Attribution

GigFlow began as a fork of [**Money Tracker**](https://github.com/ayastreb/money-tracker) by **Anatoliy Yastreb**, an open-source income and expense tracker released under the MIT License. The original commit history is preserved in this repository. Money Tracker contributed the integer-cents money model, multi-currency support, the transaction and account model, report calculations, CSV import/export and their tests. GigFlow's gig-worker features, new architecture and backend are new work. Each phase report lists what changed.

GigFlow is not affiliated with or endorsed by the original author.

## License

MIT. See [LICENSE](LICENSE). The original copyright notice is retained as the license requires.
