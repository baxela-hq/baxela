# Phase X — Payment module

Written against MASTER v0.3 · Track: Commerce ε · Executor: agent · Depends on: S · Parallel with: T/U/V/W. **Second-largest risk phase after K — owner reviews drivers line-by-line.**

## Goal

Port Payment (6,092 prod LOC, 17 controllers, 14 actions, 4 models, 4 migrations, 6 requests, 17 routes; 7,251 test LOC as spec material): driver manager, 8 drivers (Manual, Stripe, Adyen, Checkout.com, Mercadopago, Nowpayments, Paypal, Razorpay), credentials, intents/captures, refunds, webhook ingestion with signature verification + idempotency.

Laravel source: `apps/backend/Modules/Payment/**` — especially `routes/api/webhook.php` (`POST /{tenantSlug}/{driver}` — **the `{tenantSlug}` route parameter is the AUTHORITATIVE Stage-2 tenant signal on this audience; all tenant headers are ignored**), `docs/plans/multi-tenancy.md` §6.3 (per-tenant driver-credential resolver), `docs/plans/gap-a1-refund-claims.md`, `gap-b4-refund-drivers.md`, `Modules/Core` idempotency service (F).

## Steps

1. Loop 0–4: payments/methods/credentials/webhook-events tables (tenant-scoped; §4.4), entities, DDL parity.
2. **DriverManager pattern:** port the manager (registration, resolution by method, config/credential injection) mirroring `PaymentDriverManager.php` + `DriverCredentialState`.
3. **Drivers, in this order:** (a) Manual (pure logic — ports the state semantics), (b) Stripe via official `stripe` npm SDK (parity of the PHP SDK usage: payment intents, webhooks signature check with the raw body — Nest needs raw-body capture middleware for signature verification; wire it globally in this phase), then (c) the remaining six via their HTTP APIs (Adyen, Checkout.com, Mercadopago, Nowpayments, Paypal, Razorpay) — one sub-step each: read the PHP driver, port request/response/error mapping byte-faithfully, port its webhook signature scheme. Sandbox keys via env; never real keys.
4. Payment flows: create intent from cart/order reference, capture/confirm callbacks, status transitions (state map extracted + documented), refunds (incl. gap-a1 refund-claim semantics + partial refunds), failures/timeouts.
5. **Webhook ingestion (audience: webhook):** tenant resolution via the **`{tenantSlug}` route parameter** (F's Stage-2 webhook mechanism; headers ignored — `multi-tenancy.md` §6.3 per-tenant credential resolver), per-driver signature verification (constant-time compare), event dedup via F's full §6.6 idempotency service (claim/fencing/committed-marker — port usage exactly, incl. provider idempotency keys derived from the stable logical identity), replay protection, response codes (what each driver expects — 200/201/empty — replicate).
6. Credential management routes (admin) with the credential-state validation flow; method enable/disable per tenant. **Transfer (R2-04):** port Payment's standard participant (payment methods, `uuid`-keyed refunds per the standard) in THIS phase — loop step 11b.
7. Loop 14 matrix: manual-driver full flow specs (deterministic), Stripe flow with mocked webhook payloads (harness fixture: recorded signed payloads from Laravel dev via a test key — or replayed fixtures committed under `packages/parity/fixtures/payment/`), webhook signature-failure families per driver (401/400 parity), refund happy/partial/failure, idempotent re-delivery (same webhook twice → single effect).
8. Loop 15–16.

## Verification

- Parity matrix green; raw-body signature verification proven for Stripe; idempotent webhook redelivery proven; driver port checklist (8/8) in ported log with the PHP↔TS mapping notes each.

## Acceptance criteria

- [ ] 8/8 drivers ported; webhook + idempotency semantics parity; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
