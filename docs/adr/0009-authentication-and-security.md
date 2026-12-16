# 0009: Session cookies, scrypt password hashing and defense in depth

- **Status:** Accepted
- **Date:** 2026-12-15
- **Amends:** the roadmap's "Argon2 hashing"

## Context

GigFlow stores earnings and tax data, so accounts must be protected well even in a portfolio project. The roadmap planned Argon2. Argon2 in Node needs a native module (`argon2`), which requires a compiler toolchain on every machine and image that builds it; this project already hit broken native builds on macOS in Phase 0.

## Decision

**Password hashing: scrypt** from `node:crypto`. scrypt is memory-hard and listed by the OWASP Password Storage Cheat Sheet as the alternative when Argon2id is unavailable. Parameters follow OWASP (N=2¹⁷, r=8, p=1) and are stored in each hash (`scrypt$N$r$p$salt$hash`), so the cost can be raised later and old hashes still verify. Passwords are Unicode-normalized (NFKC) before hashing; length is limited to 10–200 characters to bound hashing work.

**Sessions, not JWTs.** Signing in creates a random 256-bit token sent in a cookie; the database stores only its SHA-256. Sessions can be revoked instantly (sign out deletes the row), and a database leak exposes no usable tokens. Nothing is kept in `localStorage`, so injected script can't read the session.

**Cookie:** `httpOnly`, `SameSite=Lax`, `Secure` in production, 30-day expiry.

**CSRF:** `SameSite=Lax` stops cross-site POSTs from carrying the cookie; in addition, state-changing requests with an `Origin` header from another host are rejected with 403.

**Login hardening:** signup and login are rate-limited (10 per minute per IP). Unknown emails still run one scrypt verification against a decoy hash, and wrong-password and unknown-email responses are identical, so neither timing nor message reveals which emails have accounts.

**Headers:** helmet with a strict Content Security Policy (`default-src 'self'`, no inline scripts, `frame-ancestors 'none'`), HSTS and `nosniff`.

**Demo accounts:** `POST /api/auth/demo` creates a throwaway account with seeded sample data. Demo accounts have no password (they can't be signed into again), are rate-limited, and are removed once they are 24 hours old (cleanup runs whenever a new demo starts). Set `DEMO_ENABLED=false` to turn the feature off.

## Consequences

- No native dependencies: the production image installs with `--ignore-scripts`.
- Each login costs about 128 MB of memory for a fraction of a second; the rate limit keeps that bounded. Tests use a much cheaper cost.
- Not yet done: email verification, password reset and account deletion need an email provider (later phase). The rate limiter is in-memory, which is fine for one instance; several instances would need a shared store.
