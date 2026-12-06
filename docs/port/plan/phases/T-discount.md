# Phase T — Discount module

Written against MASTER v0.3 (round-2: R2-02/07 — S₁ milestone dependency, terminology fixed, transfer step) · Track: Commerce ε · Executor: agent · Depends on: **S₁** (approved checkout contract) + gateway interface from E, P (catalog data) · Parallel with: U/V/W

## Goal

Port Discount (2,878 prod LOC, 14 controllers, 10 actions, 3 models, 5 migrations, 2 requests, 14 routes): discount/campaign entities, rule evaluation, codes, and the **`DiscountGatewayInterface` implementation** (coupon re-evaluation against the refreshed subtotal + per-item allocation via the tax contract, integer minor units, participating in Cart's transaction via `CheckoutTransactionContext` — per S's `checkout-contract.md`).

Laravel source: `apps/backend/Modules/Discount/**`.

## Steps

1. Loop 0–4: tables (discounts, campaigns/codes per models — 5 migrations; tenant-scoped), entities, DDL parity.
2. Rule engine: extract the conditions DSL as implemented (cart-item predicates, thresholds, category/product scoping, stacking/exclusivity rules, priority) and port evaluation order + tie-breaking exactly; document in `rules.md`.
3. **Gateway implementation** per `checkout-contract.md` (this replaces E's fail-closed adapter): application order inside the discount step, per-item vs cart-level allocation, rounding per the contract, `ctx.manager` for all writes.
4. Code validation flows (apply/remove code on cart — error families: invalid/expired/exhausted/not-applicable), admin CRUD (14 routes via loop 5–13), usage counters/limits semantics.
5. Events per B's catalog. **Transfer (R2-04):** port Discount's standard participant (two-pass redemptions per the standard) in THIS phase — loop step 11b.
6. Loop 14 matrix: apply/remove happy+error families, rule outcomes across seeded scenarios (build 5–6 fixture carts exercising each rule type — record goldens from Laravel), stacking conflicts, admin CRUD validation.
7. Loop 15–16.

## Verification

- Parity matrix green; totals-with-discount specs match Laravel to the minor unit.

## Acceptance criteria

- [ ] Rules doc + gateway impl in; participant ported; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
