# 0007: Phase 2 delivers a working vertical slice of the gig features

- **Status:** Accepted
- **Date:** 2026-12-15
- **Amends:** the roadmap's Phase 2–5 split

## Context

The roadmap planned four phases in layers: API and database (2), a rebuilt general-purpose app (3), gig-worker features (4), analytics and launch (5). Building in layers means nothing a user or reviewer can try until Phase 4, and the general-purpose screens of Phase 3 (accounts, transfers, multi-currency) are the least differentiated part of the product.

The requirements ([`requirements.md`](../product/requirements.md)) rank the gig features highest: true hourly rate, platform earnings, mileage, expenses and the tax set-aside are the Musts.

## Decision

Phase 2 builds **one vertical slice through every layer** for the Must features:

- `@gigflow/core`: gig records, profit and hourly earnings, the tax estimator, analytics.
- `apps/api`: auth, PostgreSQL, CRUD for shifts, expenses and trips, a summary endpoint.
- `apps/web`: dashboard, logging screens, taxes, settings, one-click demo.
- Deployment: Docker image, Render blueprint, a production smoke test in CI.

Deferred to later phases: Prop 22 earnings check, irregular-income budget, platform CSV import presets, general accounts and transactions, multi-currency, OpenAPI docs, Playwright suite.

The data model is gig-specific (shifts, expenses, trips) instead of the generic accounts and transactions of Money Tracker. A shift carries hours and miles, which a bank-style transaction can't express; generic tracking can be added beside it later.

## Consequences

- A deployable product exists after Phase 2, and every Must feature is usable end to end.
- Phases 3–5 become iterations on a working app rather than layers waiting to be connected.
- The legacy app remains in `legacy/` until general-purpose tracking is either rebuilt or dropped; that is a product decision for a later phase.
