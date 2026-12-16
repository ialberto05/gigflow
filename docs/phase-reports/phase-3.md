# Phase 3 report: security, account controls and polish

- **Branch:** `phase-3/security-polish`
- **Date:** 2026-12-15
- **Goal:** harden security, give users control over their account and data, make every screen work well on a phone, and add automated accessibility checks.

| Editing a shift                                | Settings                                 | Shifts on a phone                                     |
| ---------------------------------------------- | ---------------------------------------- | ----------------------------------------------------- |
| ![Editing a shift](assets/phase-3-editing.png) | ![Settings](assets/phase-3-settings.png) | ![Shifts on a phone](assets/phase-3-shifts-phone.png) |

## What changed

### Retired the legacy app ([ADR 0012](../adr/0012-retire-legacy-app.md))

`legacy/` (the 2017 Create React App code) was removed from the working tree. Its logic already lived in `@gigflow/core`, it never shipped, and its dependency tree carried **185 open Dependabot alerts** that could not be fixed without a rewrite. The tag `money-tracker-final` marks the last commit containing it, all file history is kept, and attribution is unchanged. Open Dependabot alerts went from 185 to 0, and CI runs one job fewer.

Dependabot alerts were also switched on for the repository (only version updates were on before), so new advisories surface automatically.

### Account security and privacy ([ADR 0013](../adr/0013-account-controls.md))

| Feature              | Behavior                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------- |
| Change password      | Requires the current password; ends every session and issues a fresh one (session rotation) |
| Sign out everywhere  | Ends every session for the account                                                          |
| Delete account       | Password re-entry; all records removed by cascading deletes                                 |
| Export data          | Shifts, expenses and trips as CSV, with spreadsheet formula injection neutralized           |
| Per-account throttle | 10 failed sign-ins per email per 15 minutes, across all IPs; `429` with `Retry-After`       |

Platform and category columns are now typed in the database schema, which removed the type casts in the API.

### Usability

- **Edit in place:** _Edit_ loads a record into the form (amounts, hours and miles converted back to text exactly) and saves with `PUT`.
- **Safer delete:** the first click arms the button ("Confirm delete"), the second deletes; it disarms itself after four seconds. No modal dialog.
- **Phone layout:** record tables become two-line rows (what and how much, then the details), and the navigation scrolls sideways without a scrollbar. No page scrolls horizontally at 390px.
- The three record pages now share one generic component configured per record type, so editing, deleting and the phone layout work the same everywhere.

### Accessibility

Every page is checked with **axe-core** in the test suite. A deliberately broken fixture (unlabeled input, image without alt text, empty button) was used to confirm the check really fails on violations. Contrast is excluded there because the test DOM has no layout; it is covered by the palette validation and the browser audit.

## Testing

| Check           | Result                                                                                                                                                         |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests           | 177 passing (core 102, API 44, web 31), up from 146                                                                                                            |
| New API tests   | Password change revokes other sessions; deletion cascades; throttle locks across IPs but not other users; export is scoped to the user                         |
| Browser run     | Phone and desktop: edit a shift ($52.21 pay + $12.34 tips shown as $64.55), two-step delete, CSV download with the session cookie, account deletion then `401` |
| Security alerts | CodeQL 0, secret scanning 0, Dependabot 0 open                                                                                                                 |

## Talking points

- **Removing code is a decision too:** the legacy app cost 185 security alerts and a CI job for zero user value; a tag keeps it recoverable.
- **Session rotation:** why a password change must end other sessions, and why the current one gets a new token.
- **Lockout trade-off:** a per-account limit stops distributed guessing but lets an attacker lock someone out; a short window and a later CAPTCHA balance it.
- **CSV injection:** user text exported to a spreadsheet can execute formulas; the fix and where the rule comes from.
- **One component, three pages:** a configuration object per record type instead of three copies of the same form and table.
