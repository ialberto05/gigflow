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

## Phase 2: API, database and auth

- ADR: API framework (Fastify vs. Express) and ORM (Prisma vs. Drizzle).
- PostgreSQL schema: users, accounts, transactions, categories, platforms, shifts/hours, mileage trips, tax profile. Versioned migrations and seed data.
- Auth: email and password with Argon2 hashing and httpOnly, Secure, SameSite cookies. No tokens in `localStorage`.
- Every query scoped to the signed-in user. Tests prove one user can't read another's data.
- Zod validation shared between API and web. OpenAPI documentation. Rate limiting, CORS allow-list, security headers.
- Exchange-rate endpoint ported from the old Lambda (HTTPS, server-side cache), if multi-currency is still wanted.
- API integration tests against a real Postgres (Testcontainers or a CI service container).

## Phase 3: Core application

- Rebuild the dashboard, accounts, transactions (filters, search, bulk edit), reports and settings.
- UI: Tailwind and shadcn/ui; charts with Recharts. Mobile-first, since gig workers live on their phones.
- Server state with TanStack Query; forms with React Hook Form and Zod.
- Accessibility: keyboard navigation, labels, contrast, automated axe checks.

## Phase 4: Gig-worker features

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

## Phase 5: Analytics, polish and launch

- **Insights (analytics skills):** income volatility (coefficient of variation), best days and hours by platform, expense-ratio trends, tax-readiness score. Methods documented in a short analysis write-up.
- Seeded demo account so reviewers can try it in one click.
- Playwright end-to-end tests on the main flows. Lighthouse ≥ 90.
- Deploy the web app, the API and managed Postgres. Health checks and structured logging.
- Our own privacy policy. Opt-in, privacy-friendly analytics.
- Portfolio packaging: README screenshots or GIF, architecture diagram, "inherited vs. built" summary, case-study write-up.

## Later (post-MVP)

Offline support, bank connections (e.g. Plaid), receipt OCR, other U.S. states, native-feeling PWA install.
