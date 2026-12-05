# Phase AA — Webhooks module (outbound)

Written against MASTER v0.1 · Track: Services ζ · Executor: agent · Depends on: Y, R (event sources), K · Parallel with: Z tail, AB, AD-prep

## Goal

Port Webhooks (2,744 prod LOC, 15 controllers, 15 routes — outbound system): subscriptions CRUD, event→endpoint delivery with HMAC signing, queued retries/backoff, dead-lettering, delivery logs. (Inbound payment/carrier webhooks live in X/V — do not duplicate here.)

Laravel source: `apps/backend/Modules/Webhooks/**` (Actions/Jobs/Listeners/Operations), B's events catalog for subscribed event families.

## Steps

1. Loop 0–4: subscriptions + delivery-log tables (tenant-scoped), entities, DDL parity.
2. **Signing:** extract the HMAC scheme (header names, algorithm, timestamp/tolerance, payload canonicalization) and port exactly — merchants' validators depend on it.
3. **Delivery pipeline:** event → endpoint matching (event-type filters per subscription) → BullMQ delivery job → result handling; retry schedule + backoff + max attempts + dead-letter path extracted from the Jobs/Operations and replicated (document the schedule in `delivery.md`).
4. Subscription CRUD + secret rotation + test-ping routes (15) via loop 5–13.
5. Loop 14 matrix: subscribe→trigger→delivery observable (harness runs a local receiver endpoint; assert headers/signature/body + timing), retry-on-500 then dead-letter, signature tolerance failures, CRUD validation.
6. Loop 15–16.

## Verification

- Parity matrix green with a live receiver fixture; signing verified against a re-implementation of the Laravel validator; retry schedule documented and matching.

## Acceptance criteria

- [ ] Delivery pipeline + signing parity; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
