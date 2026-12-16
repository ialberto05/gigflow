# Competitive analysis

_As of December 2026. Feature descriptions come from 2026 comparison guides, several of them written by app vendors, so they are indicative rather than verified. Prices vary between sources and change often, so they are deliberately left out._

## Landscape

| Product                                     | Main strength                                                 | Gap relative to GigFlow's target                                                 |
| ------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Stride**                                  | Free mileage, expense and income tracking                     | Records-focused; little help with true hourly rate or irregular-income budgeting |
| **Everlance**                               | Automatic mileage plus expense tracking                       | Strong logging; less focus on multi-platform earnings analysis                   |
| **Keeper**                                  | Expense discovery plus paid tax filing                        | Tax-centric; not a budgeting or earnings-analysis tool                           |
| **Hurdlr**                                  | Multi-platform income and expense tracking with tax estimates | Closest overall competitor; general self-employed focus, not California-specific |
| **MileIQ**                                  | Hands-free automatic mileage tracking                         | Single-purpose                                                                   |
| **Platform dashboards** (Uber, DoorDash, …) | Accurate, built-in                                            | Gross pay only, one platform at a time, no expenses or taxes                     |
| **Spreadsheets**                            | Free, flexible                                                | Manual, error-prone, no reminders                                                |

## Positioning

Existing tools are strong at **record keeping** (miles, receipts) and **tax filing**. GigFlow competes on **decisions**:

- **Net earnings per hour, per platform:** turns records into "which app and which hours are worth it".
- **California-aware tax set-aside:** federal and California (30/40/0/30) estimates in one view with due dates.
- **California earnings check:** compares engaged-time pay against the Proposition 22 guarantee (120% of minimum wage for engaged time plus a per-mile amount: $0.37/mile in 2026). No mainstream tracker in the guides reviewed offers this.
- **Budgeting for irregular income:** smoothing and buffer tracking instead of salary-style budgets.

GigFlow will not compete on automatic GPS mileage tracking or tax filing in the MVP. Both are capital-intensive (native apps, e-file certification), and others do them well. Manual and CSV entry keeps the MVP web-only.

## Risks

- Platform CSV export formats change without notice → importers are versioned presets, covered by fixture tests.
- Tax rules change every year → rates live in a versioned config with source links ([ADR 0004](../adr/0004-mvp-scope.md)); a missing year fails loudly rather than reusing old numbers.
- Users may read estimates as advice → disclaimers on every tax screen, and conservative (round-up) set-aside defaults.

## Sources

- The Rideshare Guy, [Best mileage tracker apps of 2026](https://therideshareguy.com/day-5-what-are-the-best-apps-to-track-your-mileage/)
- Gig Worker HQ, [Best mileage tracking apps for gig workers (2026)](https://gigworkerhq.com/articles/best-mileage-tracking-apps-gig-workers-2026/)
- Prime Rate, [Top expense trackers for gig workers 2026](https://primerate.com/best-expense-tracking-apps-gig-workers/)
- California State Treasurer, [Prop 22 per-mile compensation adjustment](https://www.treasurer.ca.gov/prop-22.asp)
- California FTB, [Estimated tax payments](https://ftb.ca.gov/pay/estimated-tax-payments.html) and [2026 Form 540-ES instructions](https://www.ftb.ca.gov/forms/2026/2026-540-es-instructions.html)
