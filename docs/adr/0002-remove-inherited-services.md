# 0002: Remove every service tied to the original project

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

The fork was still wired to the original author's live accounts:

| Service                                                             | Where                            | Risk                                                              |
| ------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------- |
| Google Analytics (`G-XL98L737PP`, `UA-111277242-1`)                 | `public/index.html`, Jekyll site | Our users' behavior sent to someone else's analytics              |
| Sentry DSN                                                          | `src/index.js`                   | Our users' errors and stack traces sent to someone else's project |
| Auth0 tenant and client ID (hard-coded)                             | `src/containers/Root.js`, `.env` | Logins handled by someone else's identity tenant                  |
| CouchDB sync and demo databases                                     | `.env`, `User.saga.ts`           | Data synced to someone else's server                              |
| Exchange-rate Lambda URL                                            | `.env`                           | Dependence on someone else's AWS bill and uptime                  |
| Surge deploy to `*.moneytracker.cc`                                 | `package.json`                   | Deploys aimed at someone else's domains                           |
| Jekyll site, CNAME, privacy policy, terms, Google site verification | `docs/`                          | His legal documents and domain presented as ours                  |

The Auth0 Rule and Webtask code (`src/webtasks/`) target platforms that have been retired.

## Decision

Remove all of it. Replace the Sentry error boundary with a local one that shows a recovery screen and logs to the console. Ship **no analytics or error telemetry** until GigFlow has its own privacy policy and an opt-in, privacy-respecting setup (planned for Phase 5).

## Consequences

- The app runs **local-only** (browser storage) until our own API and auth land in Phase 2. A banner tells users to export backups.
- Without an exchange-rate service, only the base currency (USD) is available. That's acceptable for a U.S.-focused MVP. The client now fails with a clear error instead of requesting `undefined?pairs=…`.
- The cross-rate logic from the old Lambda is still in git history (`git show main:lambda-exchange/handler.js`) for porting in Phase 2.
- Dormant demo-mode code remains; it can't activate without its environment variables. It will be replaced by a seeded demo account in Phase 5.
