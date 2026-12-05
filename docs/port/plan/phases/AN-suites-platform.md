# Phase AN — Platform-services test suites

Written against MASTER v0.1 · Track: Tests (post-port) · Executor: agent · Depends on: AL, parity complete through AD (+AG/AH/AI where landed) · Parallel with: AM

## Goal

Write vitest suites for the remaining modules: Media, Content, Menu, Notification, Webhooks (outbound), Support, Audit, Transfer, Setting leftovers (if any), Search (per AE's outcome), Realtime gateway (AG), Extensions lifecycle (AH), Builder (AI — suite sized from its re-measured scope).

## Steps

1. Media: upload validation, processing variants (hash-stable fixture), folder tree errors.
2. Content: multi-language page flows, publishing, hreflang payload.
3. Menu: tree CRUD/ordering, public tree shape.
4. Notification: listener farm dispatch (trigger → channel call asserted at the transport boundary with fakes), templates, preferences.
5. Webhooks: signing, retry schedule (fast-forwarded timers), dead-letter.
6. Support/Audit: CRUD guards, listener coverage.
7. Transfer: round-trip export/import with the parity fixtures, lock contention.
8. Extensions (AH): lifecycle state machine, compat-gate rejection, rollback.
9. Builder (AI): validator suite driven by the golden fixtures (reuse the parity spec fixtures).
10. Full-suite run policy: `pnpm -r test` green; the complete per-module suite map documented in `apps/api/AGENTS.md`.

## Verification

- All suites green ×3; full monorepo test+build run recorded.

## Acceptance criteria

- [ ] Every ported module has a suite per the slim conventions; full suite map committed.

## Ported log

(executing agent fills this in.)
