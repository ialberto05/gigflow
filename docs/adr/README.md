# Architecture Decision Records

Each ADR records one significant decision: the context, what we chose, and the consequences. ADRs are never rewritten after acceptance. A later ADR supersedes an earlier one instead.

| #                                              | Decision                                                                               | Status   |
| ---------------------------------------------- | -------------------------------------------------------------------------------------- | -------- |
| [0001](0001-fork-money-tracker.md)             | Build GigFlow on a fork of Money Tracker, keeping history and attribution              | Accepted |
| [0002](0002-remove-inherited-services.md)      | Remove every service tied to the original project; no telemetry for now                | Accepted |
| [0003](0003-rebuild-instead-of-upgrade.md)     | Rebuild on a modern stack and port the domain logic, instead of upgrading in place     | Accepted |
| [0004](0004-mvp-scope.md)                      | MVP: custom TypeScript API, online-only, U.S./California market                        | Accepted |
| [0005](0005-monorepo-tooling.md)               | Monorepo with npm workspaces; TypeScript 6.0 pinned (amends 0003)                      | Accepted |
| [0006](0006-money-and-dates.md)                | Money as integer minor units; dates as ISO calendar strings                            | Accepted |
| [0007](0007-phase-2-vertical-slice.md)         | Phase 2 delivers a working vertical slice of the gig features                          | Accepted |
| [0008](0008-api-and-persistence.md)            | Fastify, Drizzle and PostgreSQL, with PGlite for development and tests                 | Accepted |
| [0009](0009-authentication-and-security.md)    | Session cookies, scrypt password hashing and defense in depth (amends the Argon2 plan) | Accepted |
| [0010](0010-web-app-and-charts.md)             | Web app stack and dependency-free, accessible charts                                   | Accepted |
| [0011](0011-tax-estimation-model.md)           | Tax reserve estimation model                                                           | Accepted |
| [0012](0012-retire-legacy-app.md)              | Retire the legacy app from the working tree; tag `money-tracker-final`                 | Accepted |
| [0013](0013-account-controls.md)               | Account controls: password change, session revocation, deletion and export             | Accepted |
| [0014](0014-prop-22-earnings-check.md)         | California Prop 22 earnings check                                                      | Accepted |
| [0015](0015-steady-paycheck-and-csv-import.md) | Steady paycheck budget and all-or-nothing CSV import                                   | Accepted |
| [0016](0016-testing-and-performance.md)        | End-to-end testing, performance budget and serving strategy                            | Accepted |
| [0017](0017-github-only-portfolio.md)          | GitHub-only portfolio project: no public hosting; Render blueprint removed             | Accepted |
