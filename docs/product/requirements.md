# Requirements and prioritization

## How features were prioritized

Two passes:

1. **RICE** (Reach × Impact × Confidence ÷ Effort) to rank features on expected value per unit of work.
   - _Reach_: of 100 target users, how many use it in a quarter.
   - _Impact_: 3 massive, 2 high, 1 medium, 0.5 low.
   - _Confidence_: how sure we are of the reach and impact estimates.
   - _Effort_: person-weeks.
     All inputs are **assumptions to validate**, not measurements. Scores come from a script so they can be re-run when estimates change.
2. **MoSCoW** to set the MVP cut, adjusting RICE for two things it ignores: **dependencies** (nothing works without accounts and sign-in) and **strategy** (the tax set-aside is GigFlow's core promise even though low confidence drags its score down; building it is how we raise that confidence).

## RICE ranking

| Rank | ID  | Feature                                        | Reach | Impact | Confidence | Effort (wks) | RICE | Phase |
| ---- | --- | ---------------------------------------------- | ----- | ------ | ---------- | ------------ | ---- | ----- |
| 1    | F3  | Earnings by platform                           | 90    | 2      | 80%        | 1            | 144  | 4     |
| 2    | F2  | Sign up, sign in, private data                 | 100   | 2      | 100%       | 1.5          | 133  | 2     |
| 3    | F5  | Mileage log with IRS deduction                 | 75    | 3      | 80%        | 1.5          | 120  | 4     |
| 4    | F1  | Accounts and transactions (CRUD, tags)         | 100   | 2      | 100%       | 2            | 100  | 3     |
| 5    | F4  | Shift log and net hourly rate                  | 70    | 2      | 80%        | 1.5          | 75   | 4     |
| 6    | F8  | Dashboard and reports                          | 100   | 1      | 100%       | 1.5          | 67   | 3     |
| 7    | F7  | Business expense categories (Schedule C)       | 80    | 1      | 80%        | 1            | 64   | 4     |
| 8    | F6  | Quarterly tax set-aside (federal + California) | 85    | 3      | 50%        | 3            | 42   | 4     |
| 9    | F10 | Irregular-income budget and buffer             | 60    | 2      | 50%        | 2            | 30   | 4     |
| 10   | F11 | Prop 22 earnings check (CA drivers)            | 35    | 2      | 50%        | 1.5          | 23   | 4     |
| 11   | F9  | CSV import (generic + platform presets)        | 60    | 1      | 50%        | 2            | 15   | 4     |
| 12   | F14 | Bank connections                               | 80    | 2      | 50%        | 6            | 13   | Later |
| 13   | F12 | Insights (volatility, best hours)              | 50    | 1      | 50%        | 2            | 12   | 5     |
| 14   | F13 | Automatic GPS mileage tracking                 | 75    | 2      | 50%        | 8            | 9    | Later |

## MVP cut (MoSCoW)

| Must have (MVP)                                                                                                                             | Should have (MVP if time allows)                                           | Could have                    | Won't have (MVP)                        |
| ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------- | --------------------------------------- |
| F1 Accounts and transactions · F2 Sign-in · F3 Earnings by platform · F4 Net hourly rate · F5 Mileage log · F6 Tax set-aside · F8 Dashboard | F7 Schedule C categories · F10 Irregular-income budget · F11 Prop 22 check | F9 CSV presets · F12 Insights | F13 GPS tracking · F14 Bank connections |

**Why F6 is a Must despite rank 8:** it's the main reason a gig worker would choose GigFlow over a mileage app. Its low confidence reflects uncertainty about getting the estimate _right_, which is a reason to build it carefully with test fixtures from IRS and FTB worked examples, not a reason to defer it.

**Why F13 and F14 are Won't:** both score low because of high effort (native app or aggregator contracts), and both are areas where competitors are already strong.

## User stories and acceptance criteria (Must haves)

**F2: Sign-in.** _As a gig worker, I want a private account so that my financial data is only visible to me._

- Sign up with email and password; passwords are stored only as Argon2 hashes.
- Sessions use httpOnly, Secure, SameSite cookies; nothing sensitive in `localStorage`.
- Every API query is scoped to the signed-in user; an automated test proves user A cannot read user B's data.

**F1: Transactions.** _As a worker, I want to record income and expenses quickly so that my records stay complete._

- Add an expense or income in at most 3 fields plus save (amount, platform or category, date defaults to today).
- Amounts are validated like `parseAmount`: "$1,234.56" accepted, "12abc" rejected with a clear message.
- Editing or deleting a transaction updates account balances correctly (`accountMutations`).

**F3: Earnings by platform.** _As a multi-app worker, I want to see earnings per platform so that I know where my money comes from._

- Income can be tagged with a platform from a preset list (Uber, Lyft, DoorDash, Instacart, Upwork…) or a custom one.
- Weekly and monthly view of gross earnings per platform, with share of total.

**F4: Net hourly rate.** _As a worker deciding when to work, I want my real hourly rate per platform so that I can choose the best hours._

- Log a shift with platform, start/end or total hours.
- Net hourly rate = (platform earnings − attributed expenses) ÷ hours, shown per platform and per week.
- Shifts without hours are excluded from the rate and flagged, never counted as zero hours.

**F5: Mileage log.** _As a driver, I want to log business miles so that I can claim the mileage deduction._

- Log trips with date, miles, purpose and optional platform.
- Deduction = business miles × the IRS standard mileage rate for that tax year, read from versioned tax config (2026: 72.5¢/mile, IRS Notice 2026-10).
- A trip in a year with no configured rate shows an error rather than using another year's rate.

**F6: Tax set-aside.** _As a self-employed Californian, I want to know how much to set aside and when to pay so that I avoid penalties._

- Estimate federal self-employment tax and income tax, and California income tax, from year-to-date net earnings, using the user's filing status and a configurable estimate method.
- Show the quarterly due dates and amounts: federal four equal installments; California 30% / 40% / 0% / 30% (FTB Form 540-ES).
- Show a recommended set-aside per payout and a running "set aside vs. owed" figure.
- Every figure is labelled an estimate, with a "not tax advice" notice and links to IRS and FTB sources.
- Calculations are unit-tested against worked examples.

**F8: Dashboard.** _As a worker, I want one screen with this week's take-home, set-aside and upcoming deadline so that I know where I stand at a glance._

- Shows net earnings (week and month), tax set-aside status, next tax due date and amount, and net hourly rate by platform.
- Loads in under 2 seconds on a mid-range phone over 4G (Lighthouse mobile).
