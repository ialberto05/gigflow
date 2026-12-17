# 0017: GigFlow is a GitHub-only portfolio project (no public hosting)

- **Status:** Accepted
- **Date:** 2026-12-17
- **Supersedes:** the Render blueprint parts of [ADR 0007](0007-phase-2-vertical-slice.md) and the [Phase 5 deployment guide](../phase-reports/phase-5.md)

## Context

GigFlow was built to be deployment-ready, and a Render blueprint (`render.yaml`) was included from Phase 2. The owner decided GigFlow is a portfolio project for GitHub, LinkedIn and internship applications, and is not to be hosted. Render's free database is also deleted 30 days after creation, which makes a free live demo fragile.

## Decision

- Remove `render.yaml`. No hosting services, databases or paid resources exist or are created for GigFlow.
- Keep the **Dockerfile** and the CI job that builds it and runs it against PostgreSQL 17. They are host-neutral and show the app is production-ready.
- Reviewers run GigFlow locally: `npm ci`, then the dev servers or `npm run build && npm start`. Both use embedded PostgreSQL, so setup takes one command and needs no accounts. The README screenshots show the app without running it.
- `docs/DEPLOYMENT.md` becomes self-hosting notes: environment variables and the built-in security.

## Trade-offs

- There is no clickable live demo. The screenshots, the one-command local setup and the demo account cover this.
- A small database-client improvement made while preparing for hosting stays: TLS follows the URL's `sslmode`, and channel binding is honoured. It applies to any PostgreSQL.
