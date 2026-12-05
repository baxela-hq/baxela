# Phase V — Shipping module

Written against MASTER v0.1 · Track: Commerce ε · Executor: agent · Depends on: S · Parallel with: T/U/W

## Goal

Port Shipping (3,449 prod LOC, 25 controllers, 21 actions, 5 models, 6 migrations, 5 requests, 25 routes): methods, zones/rates, driver-based carrier integrations incl. carrier webhook callbacks (audience: webhook), pipeline calculator.

Laravel source: `apps/backend/Modules/Shipping/**`; Shipping is the AGENTS-recommended structural mirror module (bindings/config/lang/tests layout).

## Steps

1. Loop 0–4: methods/zones/rates tables (tenant-scoped), entities, DDL parity.
2. Rate quoting: address→zone matching, weight/dimensions inputs (products carry shipping dimensions per the recent `feat(backend/catalog)` commit — get them via CatalogGateway), method filtering, price calc; document `quoting.md`.
3. Calculator: pipeline participant per S's contract (selection when multiple methods quote — what Laravel returns to the cart: available options list vs single default — replicate exactly).
4. Carrier drivers: inventory drivers from code; port each HTTP driver with identical request/response handling; **carrier webhook routes** (audience webhook, per-driver payload verification — never token auth; signature schemes byte-identical).
5. Admin CRUD (25 routes — many are method/zone/rate management) via loop 5–13; ShippingGateway impl (quote for address — consumed by Order).
6. Loop 14 matrix: quote happy (multi-zone fixtures), no-match error family, webhook signature failure (401/400 parity per driver), CRUD validation, calculator totals.
7. Loop 15–16.

## Verification

- Parity matrix green incl. webhook verification failures; quoting doc reviewed.

## Acceptance criteria

- [ ] Drivers + webhooks ported; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
