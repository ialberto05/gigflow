# 0008: Fastify, Drizzle and PostgreSQL, with PGlite for development and tests

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

Phase 2 needs an HTTP API, a relational database with migrations, and integration tests against a real database. The development machine has no Docker, and CI should not depend on external services when it doesn't have to.

## Decision

**Framework: Fastify 5.** Built-in schema-friendly routing, first-party plugins for cookies, security headers (helmet), rate limiting and static files, and `app.inject()` for fast in-process HTTP tests. Express would need more third-party middleware to reach the same baseline.

**ORM: Drizzle.** SQL-shaped, type-safe queries with no code-generation step or binary engine; migrations are plain SQL files generated from the TypeScript schema (`apps/api/drizzle/`) and reviewed in pull requests. Prisma's query engine and generated client add build steps and a larger deploy.

**Database: PostgreSQL in production; PGlite elsewhere.** PGlite is PostgreSQL compiled to WebAssembly. With no `DATABASE_URL`, the API runs on PGlite (in memory, or in a folder via `PGLITE_DIR`). Tests create a fresh in-memory database per test, apply the real migrations, and exercise real SQL: CHECK constraints, `date` columns, cascading deletes. No Testcontainers, Docker or CI service container is needed.

**Schema rules.** Money in integer cents and distance in integer tenths of a mile ([ADR 0006](0006-money-and-dates.md)); CHECK constraints for positive amounts; `(user_id, date)` indexes for the range queries every screen makes.

**Data isolation.** Every record table has a `user_id`. Each query includes the owner condition in the same `WHERE` as the id, so a guessed id from another account returns 404, exactly like a missing one. Tests create two users and prove neither can read, change or delete the other's records.

**Thin routes, logic in core.** Routes validate input with zod, load rows and call `@gigflow/core`. All calculations live in the framework-free package, where they are unit-tested.

**Single service.** In production the API also serves the built web app, so the browser talks to one origin: no CORS configuration and cookies stay first-party. esbuild bundles the API and `@gigflow/core` into one file.

## Consequences

- `npm test` runs the whole API suite against PostgreSQL semantics in seconds with no setup.
- PGlite and `pg` differ in drivers, not SQL; the `pg` path is covered by the production deployment and the CI smoke test uses PGlite. A CI job against a real PostgreSQL service is a cheap follow-up if driver-level differences ever matter.
- Drizzle is pre-1.0; upgrades are reviewed through Dependabot.
