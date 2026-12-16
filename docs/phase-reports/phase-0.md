# Phase 0 report: clean up and rebrand

- **Branch:** `phase-0/cleanup-rebrand`
- **Date:** 2026-12-15
- **Goal:** turn the Money Tracker fork into a clean GigFlow baseline. Disconnect every service owned by the original author, rebrand, keep license and attribution, and measure the starting point. No new features.

![Dashboard after Phase 0](assets/phase-0-dashboard.png)

## What changed

### 1. Removed the original author's services and telemetry ([ADR 0002](../adr/0002-remove-inherited-services.md))

| Removed                                                                      | Why                                                                                                                                          |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Google Analytics tag (`public/index.html`)                                   | Would send our users' behavior to the original author's analytics. The tag was also placed outside `<head>`/`<body>`, which is invalid HTML. |
| Sentry init and Sentry error boundary                                        | Would send our users' errors to his Sentry project. Replaced by a local `ErrorBoundary` with a recovery screen.                              |
| Auth0 provider, login button, logout call                                    | Hard-coded to his Auth0 tenant (the env vars that existed were ignored).                                                                     |
| CouchDB demo databases, Lambda URL, Auth0 values (`.env`, `.env.production`) | Endpoints on his infrastructure. `.env` now holds only non-secret settings, with a warning that `REACT_APP_*` values are public.             |
| Demo banner                                                                  | Linked users to his live app.                                                                                                                |
| `src/webtasks/` (Auth0 Rule, Webtask)                                        | Dead code: both platforms are retired. It also stored per-user database passwords that the client then kept in `localStorage`.               |
| `lambda-exchange/`                                                           | His AWS deployment. The cross-rate logic is kept in git history for porting in Phase 2.                                                      |
| `deploy` script, `surge`                                                     | Deployed to his `*.moneytracker.cc` domains.                                                                                                 |
| `.codeclimate.yml`                                                           | Configuration for his Code Climate project.                                                                                                  |
| `docs/` Jekyll site                                                          | His marketing site: domain (CNAME), privacy policy, terms, Google site verification, icons and screenshots.                                  |

### 2. Rebrand

- New GigFlow mark (an upward "flow" line on a teal tile) as SVG, plus PNG icons at 32, 192 and 512 px.
- Updated the PWA manifest, page title, meta description, setup-screen title and logo alt text.
- Brand colors changed from the original indigo to teal (`#0F766E`) and deep teal (`#134E4A`). White-text contrast is 5.5:1 and 9.5:1, both above WCAG AA's 4.5:1.
- `package.json`: renamed to `gigflow`, version `0.1.0`.

### 3. License and attribution ([ADR 0001](../adr/0001-fork-money-tracker.md))

- `LICENSE`: original MIT text and Anatoliy Yastreb's copyright line unchanged. Added a second line for GigFlow's modifications.
- `README.md`: rewritten for GigFlow, with an **Attribution** section naming and linking the original project and stating what it contributed.
- Full git history preserved.

### 4. Small fixes made along the way

- **Exchange rates:** with no service configured, the client used to request the literal URL `undefined?pairs=…`. It now returns the base-currency rate when that's all that's needed, and otherwise fails with a clear message. It also no longer **mutates the caller's array** (the old code `push`ed into its argument). Covered by 3 new tests in `src/util/currency.test.js`.
- Typo fixed in the "delete data" confirmation ("will de deleted").
- Sync warning reworded for local-only mode: it now points users to Data Export for backups.

### 5. Engineering docs

- `docs/ROADMAP.md`: phases 0–5, updated with the scope decisions.
- `docs/adr/0001`–`0004`: fork, removed services, rebuild strategy, MVP scope.

## Verification

| Check                                              | Before (baseline on `main`)      | After                                                                 |
| -------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------- |
| Unit tests                                         | 31/32 suites, 181/181 tests pass | 32/33 suites, **184/184** tests pass (3 new)                          |
| Production build                                   | Compiles; JS 269.78 kB gzip      | Compiles; **JS 225.76 kB gzip (−16%)** from removing Sentry and Auth0 |
| `npm audit`                                        | 120 (9 critical, 36 high)        | **112 (6 critical, 35 high)**                                         |
| Original project's IDs or URLs in the built bundle | Present                          | **None** (searched for GA ID, Sentry, Auth0, moneytracker)            |
| Manual end-to-end check (headless Chrome)          | n/a                              | Setup → create account → dashboard → settings. No console errors.     |

**The one failing suite is environmental, not a regression.** `User.reducer.test.ts` imports the Node build of PouchDB, which needs the native `leveldown` module. This Mac's Xcode command-line tools are broken, so the module can't compile here, and dependencies were installed with `npm ci --force --ignore-scripts`. It fails the same way on the untouched baseline. It should pass in GitHub Actions (Linux with build tools), and it goes away in Phase 1 when PouchDB is removed.

**Why the audit is still high:** almost all of the remaining 112 come from Create React App's toolchain, which wrongly sits in `dependencies`. Phase 1 replaces CRA with Vite ([ADR 0003](../adr/0003-rebuild-instead-of-upgrade.md)) instead of patching it.

## Inherited vs. built in this phase

- **Inherited, unchanged:** all application logic (accounts, transactions, reports, CSV import/export, currency math) and its tests.
- **Built or changed:** service removal, the local error boundary, the exchange-rate guard and its tests, brand assets and colors, README, license line, roadmap and ADRs.

## Known issues carried into Phase 1

- CSV importer bugs: module-level state duplicates data across imports, no quoted fields, `\r` line endings, crash on a trailing transfer row.
- CI runs Node 18 and 20, both past end-of-life, and needs `npm ci --force`.
- Dormant demo-mode code (it can't activate without env vars).
- The "Budget" page is still a placeholder.
- Build warning about a missing source map in `chartist-plugin-tooltips` (harmless; Chartist is replaced in Phase 3).

## Interview talking points

- **"How did you start?"** I audited the codebase before writing code: architecture, dependencies, security and license. The audit showed the fork was still sending analytics, error reports and logins to the original developer's accounts. Fixing that came before any features.
- **"How do you handle open-source licensing?"** MIT allows reuse if the copyright notice is kept. I kept it, added my own line, preserved the git history and credited the original in the README. The license covers code, not identity, so I removed his branding, domains and legal pages.
- **"How do you know you didn't break anything?"** I recorded baselines first (tests, build size, audit), changed one area at a time, added tests for the code I changed, and ran a scripted end-to-end check in headless Chrome. When the first check hung, I traced it to a headless-mode quirk rather than assuming the app was broken. I also separated a pre-existing environmental test failure from real regressions.
- **"Why not just upgrade the dependencies?"** Upgrading a 2017 CRA/Redux-saga stack in place touches almost every file, and most of those files will be rewritten anyway. I kept the valuable part (tested money and report logic) and planned a rebuild around it. That decision is documented in an ADR.
- **"Show me a security issue you found."** The old design gave each browser a CouchDB username and password and stored them in `localStorage`, where any XSS could steal them. The Phase 2 design uses httpOnly cookies and server-side authorization instead.
