# Phase Y — Order module, OrderGateway, invoices

Written against MASTER v1.0 · Track: Commerce ε · Executor: agent · Depends on: S, X, K, L (+T/U/V/W landed) · Parallel with: Z/AB/AD-prep

## Goal

Port Order (6,928 prod LOC, 33 controllers, 29 actions, 8 models, 8 migrations, 6 requests, 31 routes): order state machine, **the OrderGateway side of checkout** (order creation from Cart's snapshots — orchestration itself stays in S), fulfillment, cancellations with stock restore, order events, **invoices/credit notes (in scope, R1-11)** — and invert the Core→Order import edge (MASTER §3 ⚠) so Core stays dependency-free.

Laravel source: `apps/backend/Modules/Order/**` incl. `app/Actions/{Admin,User}/Invoice/*`, `app/Documents/{DocumentPdfService,MpdfRenderer}.php` + `DocumentRendererInterface`, `docs/plans/gap-b1-invoices.md`, **`docs/plans/multi-tenancy.md` §6.9 (order documents)**, B's events catalog.

## Steps

1. Loop 0–4: orders/order-items/fulfillments-family tables (tenant-scoped; `order_addresses` snapshots are store-owned tenant-scoped — distinct from L's global customer addresses), entities, DDL parity; totals snapshot columns as decimal strings.
2. **State machine:** extract states + allowed transitions + guards into `state-machine.md` (file:line citations); explicit transition-table service — no implicit status writes.
3. **OrderGateway impl (R1-06 + R2-03):** implement `OrderGatewayInterface.createFromCart(ctx, …)` from S's checkout contract — order creation from Cart's snapshots, executing against the passed `CheckoutTransactionContext` manager (never Order's default manager); nothing here re-orchestrates checkout (the HTTP route is Cart's). **Transfer (R2-04):** port Order's standard participant in THIS phase — loop step 11b.
4. Post-checkout: fulfillment tracking updates, cancellations/returns with **stock-restore listeners** (events, not direct calls — mirror Laravel's listeners; B's catalog), notification hand-off events (consumed by Z).
5. **Invoices & credit notes (R1-11 — mandatory, not optional):** port the full document lifecycle per §6.9 + gap-b1: admin issue/void/retry/list/show + user list/download routes; immutable document snapshots; generation claims + failed-generation states + retry; per-tenant artifact storage via F's storage; SHA-256 checksums; template versioning. **Renderer:** keep the `DocumentRendererInterface` shape; implement with headless Chromium (Playwright) — the Laravel model is HTML→mPDF incl. RTL documents; Chromium is the faithful replacement. Container: Playwright deps land in the `api` image (coordinate with AO's production image; dev compose mounts suffice now).
6. **Core→Order inversion:** wherever Core imported Order (B's analysis), replace with a Core-declared contract event/interface implemented by Order — enforce with a lint rule: `src/core/**` never imports `src/modules/order/**`.
7. Routes (31) via loop 5–13; OrderGateway for Webhooks/Core needs; order events as contract events.
8. Loop 14 matrix: **global sweep (R2-05): unskip + verify every `requiresPhase: Y` spec** — S's checkout e2e specs (guest + logged-in; totals with discount+tax+shipping exact to the minor unit; idempotent checkout replay), payment-failure compensation, cancellation + stock-restore observable, state-machine illegal-transition errors, permission denials, **invoice families: issue/void/retry happy+error, PDF download binary specs (extracted text + metadata + rendered-page compare per G), credit notes, tenant-scoped artifact storage, checksum verification**.
9. Loop 15–16.

## Verification

- Parity matrix green incl. checkout e2e (unskipped) and invoice binary specs; state-machine doc reviewed; core→order lint green.
- Invoice PDF from the same fixture renders equivalent content vs Laravel's mPDF output (text-extraction compare; visual spot-check by owner).

## Acceptance criteria

- [ ] Checkout e2e green; OrderGateway per contract; invoices/credit notes fully ported; inversion done; freeze logged.

## Ported log

(executing agent fills this in.)
