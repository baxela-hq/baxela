# Phase W — Inventory module

Written against MASTER v0.4 (round-3: R3-01 — gates on the S₁ milestone, not completed S) · Track: Commerce ε · Executor: agent · Depends on: **S₁** (approved checkout contract) + gateway interface from E, **P** (catalog data) · Parallel with: T/U/V (all after S₁)

## Goal

Port Inventory (1,058 prod LOC, 9 controllers, 6 actions, 1 model, 1 migration, 1 request, 9 routes): stock rows per variant, adjustments, reservations (checkout holds), and the **`InventoryGatewayInterface` implementation** (availability checks, checkout decrement, cancellation restore — participating in Cart's shared transaction per S's checkout contract).

Laravel source: `apps/backend/Modules/Inventory/**`; reservation semantics also visible in Order's checkout/cancellation listeners (read both sides before writing).

## Steps

1. Loop 0–4: stock table (tenant-scoped, keyed to variants via CatalogGateway-compatible references), entities, DDL parity.
2. Stock operations: adjust (admin), reserve/release (internal, called from checkout), availability checks; concurrency behavior — extract how Laravel guards oversell (locks? atomic increments? `lockForUpdate`?) and replicate the mechanism, not just the outcome; document `concurrency.md`.
3. InventoryGateway impl: checkAvailability, reserve, release, restore-on-cancel — the exact surface Order/Y consumes (from B's gateway catalog).
4. Wire the fail-closed adapter from S/E to the real service (replacing it as the gateway provider); routes (9) via loop 5–13; stock events per B's catalog. **Transfer (R2-04):** port Inventory's standard participant in THIS phase — loop step 11b.
5. Loop 14 matrix: adjust/reserve/release happy+error (insufficient stock error parity — code AND message), availability edge (zero, backorder semantics if present), admin CRUD validation.
6. Loop 15–16.

## Verification

- Parity matrix green; concurrency doc reviewed; oversell guard proven (two concurrent reserve specs in the harness).

## Acceptance criteria

- [ ] Gateway surface final (Y depends on it); matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
