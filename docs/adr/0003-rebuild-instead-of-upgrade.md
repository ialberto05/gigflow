# 0003: Rebuild on a modern stack instead of upgrading in place

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

The inherited stack is from 2017–2019: Create React App (deprecated), Redux-saga 0.16, react-redux 6 on React 18, React Router 4, date-fns 1, TypeScript 3.7, Semantic UI and Chartist (both unmaintained). Installing it needs `npm ci --force` because of peer-dependency conflicts. The Phase 0 baseline `npm audit` reported **120 known vulnerabilities (9 critical, 36 high)**, mostly in the CRA toolchain.

Upgrading each library in place touches nearly every file, and most of those files will be rewritten for GigFlow's features anyway.

## Decision

- **Phase 0** keeps the current stack running unchanged and fixes only what is needed (services, branding, unused dependencies), so there is a working, tested baseline.
- **Phase 1** creates a new monorepo (pnpm workspaces): `apps/web` (Vite, React, strict TypeScript), later `apps/api`, and `packages/core`, a framework-free TypeScript package. The inherited domain logic (currency, transactions, accounts, reports, CSV) and its tests move into it.
- The old app stays runnable until the new one reaches feature parity, then it is deleted.

## Consequences

- The valuable, tested logic is kept. The dated UI and state plumbing are replaced rather than patched.
- Porting the tests first gives a regression safety net: the ported core must pass the same assertions as the original.
- For a while there are two front ends in the repo. That's acceptable because the old one is frozen.
