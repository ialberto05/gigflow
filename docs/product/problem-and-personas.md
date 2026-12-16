# Problem and personas

## Problem statement

People who earn through gig platforms (rideshare, delivery, freelance marketplaces) run a small business without the tools of one. Their income arrives irregularly from several apps, nobody withholds tax from it, and their biggest costs (vehicle, fuel, phone) are only partly deductible, and only if they keep records. The result is three recurring pains:

1. **"How much did I actually make?"** Platform dashboards show gross payouts, one platform at a time. Workers rarely see earnings _after_ expenses, per hour, across all their apps.
2. **"Will I owe taxes I can't pay?"** Self-employed workers owe self-employment tax plus income tax, usually through quarterly estimated payments. California's schedule (30% / 40% / 0% / 30% of the annual amount) differs from the federal one, which makes it easy to under-save.
3. **"How do I budget when pay changes every week?"** Salary-based budgeting assumes a steady paycheck. Gig income can swing a lot week to week.

**Opportunity:** a single place that turns multi-platform earnings and expenses into three answers: true take-home pay, how much to set aside for taxes, and a budget that tolerates irregular income.

**Scope (ADR 0004):** United States, California first; web app; online-only MVP. GigFlow provides estimates and organization, **not tax or legal advice**.

## Personas

Personas are hypotheses to validate through user interviews (see [metrics](metrics.md#validation-plan)), not research findings.

### Maria, full-time rideshare driver (primary)

- 34, Los Angeles. Drives Uber and Lyft 45–50 hours a week; this is her household's main income.
- Drives roughly 1,000 miles a week. Mileage is her largest deduction, and she tracks it inconsistently.
- Got a surprise tax bill last April and paid an underpayment penalty.
- **Needs:** a reliable mileage log, a running "set aside for taxes" number, and the California and federal due dates in one place.
- **Quote (hypothetical):** _"I know what Uber paid me. I don't know what I made."_

### Jordan, student delivering part-time (secondary)

- 21, San Diego. Delivers for DoorDash and Instacart 12–20 hours a week around classes.
- Uses a car shared with family, so not all miles are business miles.
- Unsure whether they even need to file or pay estimated tax.
- **Needs:** a simple weekly view of net earnings per hour by app, to decide which app and which hours are worth it, plus plain-language tax guidance.
- **Quote (hypothetical):** _"Is DoorDash at dinner actually better than Instacart on Saturday morning?"_

### Priya, freelance designer (tertiary)

- 29, Oakland. Takes projects through Upwork and direct clients; income is lumpy (large invoices a few times a month).
- Expenses are software, equipment and a home office, not mileage.
- **Needs:** income smoothing ("pay yourself a salary"), expense categories that map to Schedule C, and quarterly tax estimates.
- **Quote (hypothetical):** _"Some months I'm rich, some months I'm scared."_

## Jobs to be done

| When…                     | I want to…                                      | So I can…                             |
| ------------------------- | ----------------------------------------------- | ------------------------------------- |
| I finish a shift          | log earnings, hours and miles in under a minute | keep accurate records without a chore |
| I plan my week            | compare my net hourly rate by platform and time | work the hours that pay best          |
| a payout lands            | know how much of it to set aside for taxes      | avoid a surprise bill and penalties   |
| a tax deadline approaches | see what I owe federal and California, and when | pay on time                           |
| my income drops           | see how long my buffer lasts                    | adjust before it's a crisis           |
