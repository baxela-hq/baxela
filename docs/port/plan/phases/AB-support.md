# Phase AB — Support module

Written against MASTER v0.3 · Track: Services ζ · Executor: agent · Depends on: K · Parallel with: commerce ε, Z, AA

## Goal

Port Support (1,979 prod LOC, 14 controllers, 12 actions, 3 models, 2 migrations, 5 requests, 14 routes): tickets + messages, public submit, admin reply/manage, Transfer participant.

Laravel source: `apps/backend/Modules/Support/**`.

## Steps

1. Loop 0–13: ticket/message tables (tenant-scoped), statuses/priorities as implemented, public submit (rate limits if present), user ticket history, admin reply/assign/close, file attachments if present (via Media gateway), notification events to Z per B's catalog, **`SupportTransfer` standard participant per `apps/backend/docs/transfer.md`** (ports in THIS phase — loop step 11b; R2-04).
2. Loop 14 matrix: submit/reply/close happy + validation + permission families, status-transition errors, cross-tenant isolation.
3. Loop 15–16.

## Verification

- Parity matrix green; schema allow-list shrinks; Bruno smoke.

## Acceptance criteria

- [ ] Module ported, frozen, matrix green.

## Ported log

(executing agent fills this in.)
