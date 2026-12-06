# Phase AM — Catalog + commerce test suites

Written against MASTER v0.3 · Track: Tests (post-port) · Executor: agent · Depends on: AL, parity complete through Y · Parallel with: AN

## Goal

Write vitest suites for Catalog (P/Q/R surface), Cart, Discount, Tax, Shipping, Inventory, Payment, Order — the commerce spine. HTTP-feature-style for checkout flows (request-in → status + key fields + DB state), direct service/action calls for domain logic (gateway implementations per `checkout-contract.md`, driver manager, state machine) — same hybrid level as the Laravel suite.

## Steps

1. Port the factories for commerce modules (they exist from P's fixture work — promote to test factories).
2. Catalog: admin CRUD families (products with variant matrix, categories, options), public listing/detail visibility, multi-language slug rules.
3. Cart + pipeline: guest-token flows, merge-on-login, totals composition with discount/tax/shipping fixtures (the parity fixture carts from T/U/V become test fixtures).
4. Commerce guards: stock reservation/oversell, tax resolution scenarios, shipping quote errors, webhook signature failures (X fixtures), refund flows.
5. Order: checkout happy path end-to-end (feature test through the route), payment-failure compensation, cancellation + stock restore, state-machine illegal transitions.
6. Payment drivers: unit tests against recorded driver fixtures (the parity fixtures double here); Manual + Stripe covered thoroughly; HTTP drivers mocked at the client boundary.

## Verification

- Suites green ×3 runs; total runtime budget recorded (escalate to the owner if the commerce set exceeds ~5 min on this machine — parallelization strategy may need a decision).

## Acceptance criteria

- [ ] All commerce modules covered per the slim-suite conventions; stable.

## Ported log

(executing agent fills this in.)
