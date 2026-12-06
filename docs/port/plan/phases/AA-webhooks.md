# Phase AA — Webhooks module (outbound)

Written against MASTER v0.2 (round-1 correction R1-10: machine API in scope; route count = 14 per B) · Track: Services ζ · Executor: agent · Depends on: Y, R (event sources), K (machine guard) · Parallel with: Z tail, AB, AD-prep

## Goal

Port Webhooks (2,744 prod LOC, 15 controllers, **14 routes** across `admin.php` + `machine.php`): the outbound system — subscriptions CRUD, event→endpoint delivery with HMAC signing, queued retries/backoff, dead-lettering, delivery logs — **plus the machine API** (`routes/api/machine.php`: list machine orders, show machine order, list machine products, show machine product; guarded by `EnsureMachineToken`, token abilities, machine rate limiting). (Inbound payment webhooks live in X — do not duplicate here.)

Laravel source: `apps/backend/Modules/Webhooks/**` incl. `app/Http/Middleware/EnsureMachineToken.php` + `routes/api/machine.php` (Actions/Jobs/Listeners/Operations), B's events catalog.

## Steps

1. Loop 0–4: subscriptions + delivery-log tables (tenant-scoped), entities, DDL parity.
2. **Signing:** extract the HMAC scheme (header names, algorithm, timestamp/tolerance, payload canonicalization) and port exactly — merchants' validators depend on it.
3. **Delivery pipeline:** event → endpoint matching (event-type filters per subscription) → BullMQ delivery job → result handling; retry schedule + backoff + max attempts + dead-letter path extracted from the Jobs/Operations and replicated (document in `delivery.md`). `DeliverWebhookJob` uses the opt-in TenantAware per-attempt middleware (§6.1) for row-authoritative rehydration — port that pattern.
4. Subscription CRUD + secret rotation + test-ping routes via loop 5–13.
5. **Machine API (R1-10):** the four endpoints on K's machine guard with identical abilities + rate limiting; ownership/read restrictions exactly as the Laravel controllers enforce.
6. Loop 14 matrix: subscribe→trigger→delivery observable (local receiver fixture; headers/signature/body + timing), retry-on-500 then dead-letter, signature tolerance failures, CRUD validation, **machine families: valid token+ability happy paths, wrong-ability/expired/revoked rejections, rate-limit 429 parity, cross-tenant data isolation**.
7. Loop 15–16.

## Verification

- Parity matrix green with a live receiver fixture; signing verified against a re-implementation of the Laravel validator; retry schedule documented and matching.

## Acceptance criteria

- [ ] Delivery pipeline + signing parity; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
