# GigFlow

**Financial management for gig workers.** GigFlow helps independent workers who earn across several platforms (rideshare, delivery, freelance marketplaces) see what they really earn, track deductible expenses and mileage, and set aside enough for quarterly taxes. The MVP focuses on workers in the United States, starting with California.

> **Status: early development (Phase 1 of 5 complete).** The product is defined and the new foundation is in place: a tested domain core and a Vite + React app. The API arrives in Phase 2 and gig-worker features in Phase 4. See the [roadmap](docs/ROADMAP.md).

## Why GigFlow

Gig income is irregular, spread across platforms and taxed differently from a paycheck: no employer withholds tax, and expenses such as mileage are deductible. Most budgeting apps assume a steady salary. GigFlow is designed around:

- **Earnings by platform:** which apps actually pay best, after expenses.
- **True hourly rate:** net earnings ÷ hours worked, per platform.
- **Mileage and expense tracking:** organized the way a Schedule C expects.
- **Quarterly tax set-aside:** federal and California estimates with due-date reminders.
- **Budgeting for irregular income:** smooth the good and bad weeks.

GigFlow is a portfolio project, not tax advice.

## Repository layout

| Path            | What it is                                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `packages/core` | Framework-free TypeScript: money, dates, transactions, reports, CSV import. Shared by the web app and (from Phase 2) the API. |
| `apps/web`      | The new GigFlow web app (Vite, React, TypeScript).                                                                            |
| `legacy/`       | The original Money Tracker app, kept running and tested until `apps/web` replaces it.                                         |
| `docs/`         | [Product definition](docs/product/), [roadmap](docs/ROADMAP.md), [ADRs](docs/adr/), [phase reports](docs/phase-reports/).     |

## Running locally

Requires Node.js 22.12+ and npm.

```bash
npm ci                  # installs every workspace
npm run dev             # web app at http://localhost:5173
npm test                # all tests (Vitest)
npm run check           # format, lint, typecheck and tests: what CI runs
npm run build           # production build
```

The legacy app has its own dependencies: `cd legacy && npm ci --force && npm start`. On macOS without working Xcode command-line tools, add `--ignore-scripts` to its `npm ci`; see the [Phase 0 report](docs/phase-reports/phase-0.md).

## Documentation

- [Product definition](docs/product/): personas, competitive analysis, prioritized requirements, success metrics
- [Roadmap](docs/ROADMAP.md)
- [Architecture decision records](docs/adr/)
- [Phase reports](docs/phase-reports/)

## Attribution

GigFlow began as a fork of [**Money Tracker**](https://github.com/ayastreb/money-tracker) by **Anatoliy Yastreb**, an open-source income and expense tracker released under the MIT License. The original commit history is preserved in this repository. Money Tracker contributed the integer-cents money model, multi-currency support, the transaction and account model, report calculations, CSV import/export and their tests. GigFlow's gig-worker features, new architecture and backend are new work. Each phase report lists what changed.

GigFlow is not affiliated with or endorsed by the original author.

## License

MIT. See [LICENSE](LICENSE). The original copyright notice is retained as the license requires.
