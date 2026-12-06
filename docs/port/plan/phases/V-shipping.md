# Phase V — Shipping module

Written against MASTER v0.4 (round-3: R3-01 — gates on the S₁ milestone, not completed S) · Track: Commerce ε · Executor: agent · Depends on: **S₁** (approved checkout contract) + gateway interface from E, **Q** (CatalogGateway for product shipping dimensions) · Parallel with: T/U/W (all after S₁)

## Goal

Port Shipping (3,449 prod LOC, 25 controllers, 21 actions, 5 models, 6 migrations, 5 requests, 25 routes across **admin + user audiences only — verified: `routes/api/` contains `admin.php` and `user.php`, no webhook routes, no carrier drivers**): methods, zones/rates, rate quoting, and the `ShippingGatewayInterface` implementation.

Laravel source: `apps/backend/Modules/Shipping/**`; Shipping is the AGENTS-recommended structural mirror module (bindings/config/lang/tests layout). If B's inventory later surfaces carrier functionality elsewhere, it gets a plan addendum — this phase does not invent it.

## Steps

1. Loop 0–4: methods/zones/rates tables (tenant-scoped), entities, DDL parity.
2. Rate quoting: address→zone matching, weight/dimensions inputs (products carry shipping dimensions per the recent `feat(backend/catalog)` commit — get them via CatalogGateway), method filtering, price calc; document `quoting.md`.
3. **`ShippingGatewayInterface` impl** per S's checkout contract (selection when multiple methods quote — what Laravel returns to the cart: available options list vs single default — replicate exactly; shipping-tax interaction follows the tax contract).
4. Admin CRUD (25 routes — method/zone/rate management) via loop 5–13.
5. **Transfer (R2-04):** port Shipping's standard participant in THIS phase — loop step 11b.
6. Loop 14 matrix: quote happy (multi-zone fixtures), no-match error family, CRUD validation, gateway totals within S's baseline specs.
7. Loop 15–16.

## Verification

- Parity matrix green; quoting doc reviewed.

## Acceptance criteria

- [ ] Methods/zones/rates + gateway ported; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
