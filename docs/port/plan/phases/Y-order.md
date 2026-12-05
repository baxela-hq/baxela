# Phase Y — Order module + checkout orchestration

Written against MASTER v0.1 · Track: Commerce ε · Executor: agent · Depends on: S, X, K (+T/U/V/W landed; R for product data) · Parallel with: Z/AB/AD-prep

## Goal

Port Order (6,928 prod LOC, 33 controllers, 29 actions, 8 models, 8 migrations, 6 requests, 31 routes): order state machine, checkout orchestration (cart→order snapshot), fulfillment, cancellations with stock restore, order events, OrderGateway — and invert the Core→Order import edge (MASTER §3 ⚠) so Core stays dependency-free.

Laravel source: `apps/backend/Modules/Order/**`, checkout flow docs if any under `docs/`, B's events catalog for the order event list, gap-b1-invoices.md for the invoice question (OQ-5).

## Steps

1. Loop 0–4: orders/order-items/fulfillments-family tables (tenant-scoped), entities, DDL parity; totals snapshot columns as decimal strings.
2. **State machine:** extract states + allowed transitions + who can trigger each (guards) into `state-machine.md` (citing Laravel sources); implement as an explicit transition table service — no implicit status writes anywhere.
3. **Checkout orchestration action:** cart→order transactional flow: totals snapshot via S's pipeline (final composition incl. T/U/V), addresses snapshot (User), payment attach (X intent reference), inventory reserve (W gateway), cart finalization; transaction boundaries + compensation semantics exactly as Laravel (what rolls back when payment attach fails, etc.).
4. Post-checkout: fulfillment tracking updates, cancellations/returns with **stock-restore listeners** (events, not direct calls — mirror Laravel's listeners; B's catalog), notification hand-off events (consumed by Z).
5. **Core→Order inversion:** wherever Core imported Order (B's analysis), replace with a Core-declared contract event/interface implemented by Order — verify with an eslint/di rule that `src/core/**` never imports `src/modules/order/**`.
6. Routes (31: admin order mgmt, user order history/detail, webhook-ish fulfillment callbacks if present) via loop 5–13; OrderGateway impl for Webhooks/Core needs; order events as contract events.
7. **Invoices (OQ-5):** if invoices are user-facing today, port per the review-round decision (pdf-lib vs headless-chrome vs defer); if dormant, document and defer. Either way record the decision here.
8. Loop 14 matrix: checkout happy path end-to-end (guest + logged-in carts; totals with discount+tax+shipping cent-for-cent), payment-failure compensation, cancellation + stock-restore event observable, state-machine illegal-transition errors, permission denials.
9. Loop 15–16.

## Verification

- Parity matrix green incl. full checkout flows; state-machine doc reviewed; core→order import rule green.

## Acceptance criteria

- [ ] Checkout e2e parity; state machine complete; inversion done; freeze logged.

## Ported log

(executing agent fills this in.)
