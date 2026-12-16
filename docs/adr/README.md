# Architecture Decision Records

Each ADR records one significant decision: the context, what we chose, and the consequences. ADRs are never rewritten after acceptance. A later ADR supersedes an earlier one instead.

| #                                          | Decision                                                                           | Status   |
| ------------------------------------------ | ---------------------------------------------------------------------------------- | -------- |
| [0001](0001-fork-money-tracker.md)         | Build GigFlow on a fork of Money Tracker, keeping history and attribution          | Accepted |
| [0002](0002-remove-inherited-services.md)  | Remove every service tied to the original project; no telemetry for now            | Accepted |
| [0003](0003-rebuild-instead-of-upgrade.md) | Rebuild on a modern stack and port the domain logic, instead of upgrading in place | Accepted |
| [0004](0004-mvp-scope.md)                  | MVP: custom TypeScript API, online-only, U.S./California market                    | Accepted |
| [0005](0005-monorepo-tooling.md)           | Monorepo with npm workspaces; TypeScript 6.0 pinned (amends 0003)                  | Accepted |
| [0006](0006-money-and-dates.md)            | Money as integer minor units; dates as ISO calendar strings                        | Accepted |
