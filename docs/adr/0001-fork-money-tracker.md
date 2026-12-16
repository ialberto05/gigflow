# 0001: Build GigFlow on a fork of Money Tracker

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

GigFlow needs a solid money-handling core: amounts, currencies, accounts, transactions and reports. [Money Tracker](https://github.com/ayastreb/money-tracker) (MIT, © 2017 Anatoliy Yastreb) already has one, with tests. The rest of it (CRA, Redux-saga, Semantic UI, PouchDB/CouchDB sync) is dated.

## Decision

Fork Money Tracker. Keep the full git history, the original MIT copyright notice and a visible attribution in the README. Add a second copyright line for GigFlow's changes.

## Consequences

- We start from tested domain logic. Notably, money is stored as **integer minor units (cents)** with per-currency decimal places, which avoids floating-point rounding errors.
- The license requires only that the copyright and permission notice be kept. We follow that and also credit the original openly.
- MIT covers the code, not the original author's identity or services. His brand, domains, legal pages and accounts are removed (see [ADR 0002](0002-remove-inherited-services.md)).
- Because the history is preserved, anyone can see exactly what was inherited and what is new. Phase reports document that split explicitly.
