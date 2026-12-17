# 0016: End-to-end testing, performance budget and serving strategy

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

Before launch, GigFlow needed evidence that the whole system works in a real browser, not only in unit tests with a mocked API in jsdom. It also needed to load fast on a phone over a slow network, which is how many gig workers would use it.

## Decision

- **Playwright end-to-end tests** run against the **production bundle**: the API serving the built web app, with a fresh in-memory PostgreSQL (PGlite).
  - They run in CI on Chromium, on desktop and on a Pixel 7 viewport.
  - Locally they can use installed Chrome (`PW_CHANNEL=chrome`), so no browser download is needed.
  - One demo session is shared through a Playwright setup project, so the suite respects the API's own limit of 5 demo accounts per minute instead of loosening it for tests.
- **Accessibility in a real browser:** axe runs with WCAG 2.2 AA rules on every page in light and dark mode. Unlike jsdom, a real browser computes colour, so contrast gets checked too.
- **Serving:**
  - The build writes Brotli and gzip copies of text assets, and `@fastify/static` serves them (`preCompressed`). This costs no CPU per request and needs no compression dependency.
  - Content-hashed `/assets/*` are cached for a year as `immutable`; the app shell is `no-cache`, so deploys show up at once.
  - Paths that look like files get a real 404 instead of the app's HTML.
- **No layout shift:** `scrollbar-gutter: stable` reserves the scrollbar's space before content loads.
- **Session check:** `GET /api/auth/me` answers `200 { user: null }` when signed out. Being signed out is a normal state, and a 401 put an error in the browser console on every visit.
- **The Docker image is tested in CI:** CI builds it and runs it against PostgreSQL 17 (migrations, health, app shell, demo data). The deployment path is then verified even though the development machine has no Docker.

## Results

The end-to-end suite found two bugs the unit tests could not:

- **Sign-out:** after signing out, the signed-in layout stayed on screen. The query cache was cleared while the route guard was still subscribed to the old query.
- **Contrast:** white labels on the orange and green chart segments measured about 2.4–2.9:1, below the 4.5:1 that WCAG AA requires.

Lighthouse found the layout shift (CLS 0.80 → 0.03) and the uncompressed bundle (364 KiB → 96 KiB). Final local scores: performance 97–100, and 100 for accessibility, best practices and SEO, on mobile and desktop.

## Trade-offs

- **E2E speed:** the end-to-end tests run serially with one worker, which is slower but deterministic. The suite takes about 15 seconds.
- **Lighthouse isn't in CI:** scores on shared CI runners vary too much to gate merges on. The audit is documented in the Phase 5 report and repeatable with `npx lighthouse`.
- **No route-level code splitting:** the whole app is 96 KiB compressed. At that size, splitting it would add complexity and save little.
