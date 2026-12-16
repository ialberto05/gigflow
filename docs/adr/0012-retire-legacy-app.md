# 0012: Retire the legacy Money Tracker app from the working tree

- **Status:** Accepted
- **Date:** 2026-12-15
- **Supersedes:** the "keep `legacy/` running" part of [ADR 0005](0005-monorepo-tooling.md); settles the open question in [ADR 0007](0007-phase-2-vertical-slice.md)

## Context

`legacy/` held the original Create React App code, kept so it could be compared and tested while the new app was built. By Phase 3:

- Its domain logic (money, currencies, transactions, accounts, reports, CSV import) had been ported to `@gigflow/core`, with tests, and the inherited bugs fixed.
- The GigFlow app had replaced it as the product. The legacy app is not part of the build, the Docker image or the deployment.
- Its 2017-era dependency tree (React Scripts 1, PouchDB, Auth0 SDKs) carried **185 open Dependabot alerts**, 100+ of them high or critical. None can be fixed without rewriting the app, and they drown out alerts that would matter.
- General-purpose account and transfer tracking is not in GigFlow's requirements; the personas need gig income, costs and taxes.

## Decision

- Remove `legacy/` from the working tree, with its CI job and the lint, format, CodeQL and Docker exclusions it needed.
- Tag the last commit that contains it as **`money-tracker-final`**. The full history of every original file stays in the repository (`git log --follow`), and `git checkout money-tracker-final` restores the old app.
- Keep the attribution: the original copyright line in `LICENSE`, the README section, and the in-app footer credit are unchanged.
- General accounts and transactions are dropped from the roadmap. The ported modules stay in `@gigflow/core` (CSV parsing and reports are tested and may be reused for imports).

## Consequences

- Dependabot alerts now describe GigFlow's real dependencies only.
- CI is faster (one job fewer) and every check covers code that ships.
- Anyone comparing old and new code uses the tag instead of a folder.
