# 0010: Web app stack and dependency-free charts

- **Status:** Accepted
- **Date:** 2026-12-15
- **Amends:** the roadmap's Tailwind, shadcn/ui and Recharts choices

## Context

The dashboard needs a handful of chart forms (columns, horizontal bars, a segmented bar, stat tiles), server state that refreshes after every change, and URLs that can be shared.

## Decision

- **React Router** for routes; the selected date range lives in the URL (`?range=4w`).
- **TanStack Query** for server state. Saving a shift invalidates the record list and the summary, so every number on screen stays consistent. While a new range loads, charts keep the previous data at reduced opacity instead of flashing a spinner.
- **Plain CSS with custom properties** instead of Tailwind and shadcn/ui. The app has a small number of screens; a few hundred lines of CSS with color roles is easier to read in a review than utility classes, and dark mode is a second set of variable values.
- **Charts are our own components** (`apps/web/src/components/charts.tsx`) instead of Recharts. The forms needed are simple; building them keeps the bundle small and lets every chart follow the same rules:
  - one axis, a zero baseline, round tick values, hairline gridlines;
  - thin bars (24px max) with 4px rounded ends and a 2px gap;
  - text in text colors, never in the series color;
  - a tooltip on hover **and** keyboard focus; every mark is a focusable button with a full accessible name;
  - a "Show as table" view under every chart, so no value depends on hovering or on seeing color.
- **Colors were validated, not picked by eye.** Series colors were run through a palette validator for lightness band, chroma, contrast against each mode's surface, and separation under simulated color-vision deficiency. The teal series color (`#0d9488`) passes in both light and dark mode; the three tax parts use a categorical set that passes in both modes, with visible labels and a legend.

## Consequences

- About 106 kB of JavaScript gzipped for the whole app.
- New chart forms (lines, scatter) would take real work; adopting a chart library then is a reasonable choice, keeping the rules above.
