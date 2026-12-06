# Phase U — Tax module

Written against MASTER v0.2 (R1-06: implements the existing `TaxGatewayInterface`) · Track: Commerce ε · Executor: agent · Depends on: S (checkout contract + gateway interface) · Parallel with: T/V/W

## Goal

Port Tax (2,290 prod LOC, 14 controllers, 10 actions, 2 models, 2 migrations, 2 requests, 14 routes): tax rates by country/region/class, calculation service, and the **`TaxGatewayInterface` implementation** (item + shipping taxes per the pricing mode, integer minor units, allocation contract for discount distribution — per S's checkout contract).

Laravel source: `apps/backend/Modules/Tax/**`. Note the 63-byte index-name audit test (`PostgresValidationTest`) — tax tables carry the short composite index names (e.g. `tax_rates_country_region_class_unique`); replicate names exactly.

## Steps

1. Loop 0–4: tax rate tables (tenant-scoped), entities, DDL parity incl. exact index names.
2. Rate resolution: country/region/class matching precedence (default region vs specific, inclusive/exclusive flags, compound/nested rates if present) — extract and document `resolution.md`.
3. Calculator: pipeline participant per S's contract — price-inclusive vs exclusive handling, rounding per pipeline doc.
4. Admin CRUD (rates, classes) via loop 5–13; TaxGateway impl (list applicable rates for an address — consumed by Order/V).
5. Loop 14 matrix: resolution scenarios (5+ seeded country/region/class fixtures), inclusive/exclusive totals parity, CRUD validation errors.
6. Loop 15–16.

## Verification

- Parity matrix green; totals-with-tax specs cent-for-cent.

## Acceptance criteria

- [ ] Resolution doc + calculator; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
