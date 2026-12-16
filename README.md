# GigFlow

**Financial management for gig workers.** GigFlow helps independent workers who earn across several platforms (rideshare, delivery, freelance marketplaces) see what they really earn, track deductible expenses and mileage, and set aside enough for quarterly taxes. The MVP focuses on workers in the United States, starting with California.

> **Status: early development (Phase 0 of 5).** The app currently runs as the inherited personal-finance tracker, rebranded and cleaned up. Gig-worker features arrive in Phase 4. See the [roadmap](docs/ROADMAP.md).

## Why GigFlow

Gig income is irregular, spread across platforms and taxed differently from a paycheck: no employer withholds tax, and expenses such as mileage are deductible. Most budgeting apps assume a steady salary. GigFlow is designed around:

- **Earnings by platform:** which apps actually pay best, after expenses.
- **True hourly rate:** net earnings ÷ hours worked, per platform.
- **Mileage and expense tracking:** organized the way a Schedule C expects.
- **Quarterly tax set-aside:** federal and California estimates with due-date reminders.
- **Budgeting for irregular income:** smooth the good and bad weeks.

GigFlow is a portfolio project, not tax advice.

## Running locally

Requires Node.js 20+ and npm.

```bash
npm ci --force          # --force: the inherited dependency tree has peer conflicts (fixed in Phase 1)
npm start               # http://localhost:3000
npm test                # Jest in watch mode; CI=true npm test for a single run
npm run build           # production build in ./build
```

On macOS without working Xcode command-line tools, add `--ignore-scripts` to `npm ci`. It skips a native PouchDB module that the browser build doesn't need. See the [Phase 0 report](docs/phase-reports/phase-0.md).

Data is currently stored only in your browser (IndexedDB via PouchDB). Use **Settings → Data Export** to keep a backup.

## Documentation

- [Roadmap](docs/ROADMAP.md)
- [Architecture decision records](docs/adr/)
- [Phase reports](docs/phase-reports/)

## Attribution

GigFlow began as a fork of [**Money Tracker**](https://github.com/ayastreb/money-tracker) by **Anatoliy Yastreb**, an open-source income and expense tracker released under the MIT License. The original commit history is preserved in this repository. Money Tracker contributed the integer-cents money model, multi-currency support, the transaction and account model, report calculations, CSV import/export and their tests. GigFlow's gig-worker features, new architecture and backend are new work. Each phase report lists what changed.

GigFlow is not affiliated with or endorsed by the original author.

## License

MIT. See [LICENSE](LICENSE). The original copyright notice is retained as the license requires.
