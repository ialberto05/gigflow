# 0005: Monorepo with npm workspaces; TypeScript 6.0 pinned

- **Status:** Accepted
- **Date:** 2026-12-15
- **Amends:** [ADR 0003](0003-rebuild-instead-of-upgrade.md), which named pnpm

## Context

ADR 0003 planned a pnpm-workspace monorepo. In Phase 1:

- pnpm was not installed, and enabling it through Corepack needs administrator rights to write into the system Node directory. Contributors would hit the same friction.
- TypeScript 7 (the native compiler) is current, but `typescript-eslint` (8.76) supports TypeScript only up to 6.0. Linting with type information is a core quality gate.

## Decision

- Use **npm workspaces** (`apps/*`, `packages/*`). They ship with Node, need no global install, and do everything this repo needs (linked local packages, per-workspace scripts, one lockfile).
- Keep the old CRA app in **`legacy/`** with its own `package.json` and lockfile, outside the workspaces. It is moved, not modified, keeps its history (`git mv`), and still runs its tests in CI.
- `@gigflow/core` is an **internal package consumed as TypeScript source** (`exports` points to `src/index.ts`). Vite and Vitest compile it directly, so there is no build step and no stale `dist/`. If the Phase 2 API runtime needs compiled JS, we add a build step then.
- **Pin TypeScript to `~6.0`.** Dependabot ignores TypeScript major updates until `typescript-eslint` supports 7.
- Test on every supported Node LTS line (22, 24, 26); `engines` requires Node ≥ 22.12.

## Consequences

- One `npm ci` installs everything; `npm run check` runs format, lint, typecheck and tests across all packages.
- We give up pnpm's stricter dependency isolation. The risk (a package importing a dependency it didn't declare) is reduced by declaring workspace dependencies explicitly, e.g. `@gigflow/web` depends on `@gigflow/core`.
- Revisit TypeScript 7 when the lint toolchain supports it. Moving should be low-risk because `isolatedModules` and `verbatimModuleSyntax` are already on.
