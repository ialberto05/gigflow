# Phase 5 report: testing, performance and launch readiness

- **Branch:** `phase-5/launch`
- **Date:** 2026-12-17
- **Goal:** prove the whole app works in a real browser, make it fast on a phone, document privacy and deployment, and package the project for reviewers.

| Desktop                                                      | Phone                                             |
| ------------------------------------------------------------ | ------------------------------------------------- |
| ![Dashboard, light mode](assets/phase-5-dashboard-light.png) | ![Dashboard on a phone](assets/phase-5-phone.png) |

## What changed ([ADR 0016](../adr/0016-testing-and-performance.md))

### End-to-end tests (Playwright)

The suite runs in CI on every pull request, against the production bundle:

| Test            | What it proves                                                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Account flow    | Signed-out redirect, sign-up, log a shift ($100 over 4 h shows **$25.00/hr**), edit, two-step delete, sign out, wrong password, sign in |
| Demo            | All dashboard cards including Steady paycheck and Prop 22; tax payments page                                                            |
| Your data       | CSV export header; an import with a bad row is rejected with "Line 2: …", then a good file imports                                      |
| Accessibility   | axe WCAG 2.2 AA, **colour contrast included**, on all six signed-in pages, light and dark mode, plus the privacy page                   |
| Phone (Pixel 7) | No horizontal scrolling on the main pages                                                                                               |

### Bugs found by the new tests and audits, and fixed

| Bug                                                     | Cause                                                                             | Fix                                                                                      |
| ------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Sign-out left the signed-in app on screen               | The query cache was cleared while the route guard was subscribed to the old query | `switchUser()` updates the session in place and drops other cached data; regression test |
| Chart percentages failed contrast (about 2.4–2.9:1)     | White text on light series colours                                                | Shares moved into the legend, in text colour                                             |
| Page jumped sideways while loading (CLS 0.80)           | The scrollbar appeared once data arrived                                          | `scrollbar-gutter: stable` (CLS 0.03)                                                    |
| 364 KiB of JavaScript sent uncompressed, `max-age=0`    | No compression or caching policy                                                  | Brotli/gzip written at build time (96 KiB); hashed assets cached a year                  |
| Console error on every signed-out visit                 | The session check returned 401                                                    | It now returns `{ user: null }`                                                          |
| `/robots.txt` and missing files returned the app's HTML | SPA fallback for every path                                                       | Real 404 for file paths; `robots.txt` added                                              |

### Lighthouse (local, production build, simulated mobile and desktop)

| Page      | Mobile perf. | Desktop perf. | Accessibility | Best practices | SEO |
| --------- | ------------ | ------------- | ------------- | -------------- | --- |
| Sign-in   | 98           | 100           | 100           | 100            | 100 |
| Dashboard | 98           | 100           | 100           | 100            | 100 |
| Shifts    | 100          | 100           | 100           | 100            | 100 |
| Taxes     | 97           | 100           | 100           | 100            | 100 |
| Settings  | 100          | 100           | 100           | 100            | 100 |

### Operations and privacy

- **Logging:** structured JSON logs with `LOG_LEVEL`. Cookies, authorization headers and password fields are redacted, and a test checks that no password or session token is ever written.
- **Request IDs:** every response carries `x-request-id`, which matches the server's log line.
- **Session cleanup:** expired sessions are removed every hour.
- **Privacy page:** a plain-language notice matching what the code does. It covers the one strictly necessary cookie, the fact that there are no analytics or third-party scripts, what the logs contain, and export and deletion (CCPA).
- **Docker in CI:** a job builds the image and runs it against PostgreSQL 17, checking migrations, health, the app shell and demo data.

### Documentation

- [Deployment guide](../DEPLOYMENT.md): Render blueprint or any Docker host, every environment variable, the security checklist, and the free-tier limits. Render's free Postgres is deleted after 30 days.
- [Analytics methods](../analytics-methods.md): every dashboard formula and why it was chosen.
- README rewritten: screenshots in light, dark and phone views, an architecture diagram, and what was inherited vs. built.

## Testing

| Check                | Result                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| Unit and API tests   | 217 passing (core 117, API 58, web 42), up from 210                                                    |
| End-to-end (CI)      | 9 tests across desktop and phone, passing; repeated runs not flaky                                     |
| Docker image (CI)    | Builds, migrates PostgreSQL 17, serves the app and the demo                                            |
| Manual browser check | All 7 pages on desktop (light and dark) and on a 390 px phone; no horizontal scroll, no console errors |
| Security             | CodeQL, secret scanning and Dependabot: 0 open alerts; `npm audit` 0                                   |

## Talking points

- **Why end-to-end tests found what unit tests couldn't:** a mocked API can't show cache subscription bugs, and jsdom can't measure colour.
- **Measuring before optimizing:** Lighthouse pointed at two causes (no compression, a scrollbar-triggered layout shift). Fixing those two beat speculative code splitting.
- **Respecting your own security controls in tests:** the suite shares one demo session instead of loosening the rate limit.
- **Honest deployment docs:** free tiers have real limits (a sleeping server, an expiring database), and the guide states them.
