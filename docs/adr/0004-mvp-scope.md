# 0004: MVP scope: custom TypeScript API, online-only, U.S./California

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

The scope must be small enough to ship and large enough to show full-stack, product and analytics skills.

## Decision

1. **Backend:** a custom TypeScript API with PostgreSQL, rather than a backend-as-a-service. It shows API design, authentication, authorization, data modeling, migrations and testing directly. The framework and ORM choice is recorded in its own ADR in Phase 2.
2. **Online-only MVP:** the inherited offline sync (PouchDB/CouchDB) is dropped. Offline support can return after the MVP (it would get its own ADR) if user value justifies the complexity.
3. **Market:** United States, prioritizing California gig workers. Tax features model federal self-employment and income tax, plus California estimated payments. Rates, thresholds and due dates live in a versioned configuration file with links to official sources (IRS, California FTB), never hard-coded in logic.

## Consequences

- Client state comes from the server (cached with TanStack Query). No sync or conflict resolution is needed.
- A single currency (USD) is acceptable. The multi-currency core is kept but not emphasized.
- Tax output is an estimate with a visible "not tax advice" disclaimer.
