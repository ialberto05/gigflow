# 0013: Account controls: password change, session revocation, deletion and export

- **Status:** Accepted
- **Date:** 2026-12-15
- **Extends:** [ADR 0009](0009-authentication-and-security.md)

## Context

Phase 2 shipped sign-up, sign-in and sign-out. A finance app also needs the controls users expect when something goes wrong (a leaked password, a lost phone) and the privacy rights California gives consumers (CCPA/CPRA: access to and deletion of personal information).

## Decision

- **Change password** requires the current password. Afterwards every session of the user is deleted and a new one is issued to the current browser (session rotation), so anyone holding an old session or the old password is locked out.
- **Sign out everywhere** deletes all of the user's sessions.
- **Delete account** requires the password again (step-up confirmation) and deletes the user row; shifts, expenses, trips and sessions go with it through `ON DELETE CASCADE`, so no orphaned data remains. Demo accounts have no password and are deleted directly.
- **Export** gives the user all their records as CSV, one file per kind. Cells starting with `=`, `+`, `-`, `@`, tab or carriage return are prefixed with an apostrophe so a malicious note can't run as a spreadsheet formula (OWASP CSV injection guidance). The response is `no-store`.
- **Per-account sign-in throttle:** after 10 failed attempts for one email within 15 minutes, further attempts for that email get `429` with `Retry-After`, whatever the client IP. The existing per-IP limit stops one fast client; this stops a botnet spreading guesses over many IPs. Wrong current passwords during password change or account deletion count too.

## Trade-offs

- **Lockout as denial of service:** anyone who knows a user's email can lock that account for up to 15 minutes. The short window limits the harm; the alternative (no per-account limit) leaves passwords open to distributed guessing. A CAPTCHA after a few failures would be the next step.
- **Sign-up reveals registered emails** ("already exists"). Avoiding that requires email verification, which needs an email provider; deferred.
- **In-memory throttle:** correct for one instance. Several instances would need a shared store such as Redis.
- **No password reset by email yet:** needs an email provider (credentials and possibly cost), so it waits for deployment decisions. Until then a user who forgets their password must start a new account.
