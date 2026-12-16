# Success metrics

## North-star metric

**Weekly active trackers:** users who log at least one shift, trip or income entry in a given week. GigFlow only helps if records are kept up to date; a user who stops logging stops getting value, no matter how good the reports are.

## Supporting metrics

| Area       | Metric                                                            | MVP target | Why it matters                                   |
| ---------- | ----------------------------------------------------------------- | ---------- | ------------------------------------------------ |
| Activation | % of new users who log income from ≥ 2 platforms in week 1        | 40%        | Multi-platform view is the core differentiator   |
| Activation | % of new users who complete the tax profile                       | 50%        | Required for set-aside estimates                 |
| Engagement | Median time to log a shift                                        | < 60 s     | Logging friction is the main churn risk          |
| Value      | % of active users with a set-aside on track for the next due date | 60%        | Directly addresses the surprise-tax-bill problem |
| Retention  | Week-4 retention of activated users                               | 35%        | Tracking must become a habit                     |

## Guardrail metrics

- **Calculation correctness:** 0 known tax or money calculation defects open longer than 7 days; 100% of tax rules covered by worked-example tests.
- **Privacy:** 0 cross-user data access incidents (enforced by authorization tests in CI).
- **Performance:** dashboard Lighthouse performance score ≥ 90 on mobile.

## Instrumentation

Analytics stays off until GigFlow has its own privacy policy (ADR 0002). When it is added (Phase 5), events are opt-in, first-party, and carry no amounts, descriptions or other financial details: only event names such as `shift_logged` or `tax_profile_completed`.

## Validation plan

The personas and RICE estimates are assumptions. Before Phase 4 is finalized:

1. Interview 5–8 gig workers (at least 3 California drivers) using a short script about how they track earnings, miles and taxes today.
2. Usability-test the Phase 3 prototype with 3–5 of them: log a shift, find this week's net hourly rate.
3. Update personas, RICE inputs and MVP cut with what was learned, and record any scope change in an ADR.
