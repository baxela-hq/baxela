# Phase Q — Catalog II: admin APIs

Written against MASTER v0.3 · Track: Catalog δ · Executor: agent · Depends on: P, K (admin-route auth; skip/unskip rule) · Parallel with: T/W (data), M/N/O

## Goal

Port the admin half of Catalog's 74 routes: products (CRUD + variants + options + images management), categories (nested CRUD), option/option-value management, bulk operations, catalog gateways, catalog events, **and the separate pre-standard Catalog transfer implementation (NOT a standard Transfer participant — see step 8)**. **Catalog freezes here** (loop step 0 logs the freeze).

Laravel source: `apps/backend/Modules/Catalog/app/{Actions/Admin,Http/{Controllers,Requests}/Admin,Transformers/Admin}`, `routes/api/admin.php`, `Gateways/`, `Events/` per B's catalog.

## Steps

1. Loop 0: freeze Catalog. 1–3 for the admin surface: DTOs (18 requests → shared-per-entity DTOs incl. the multi-language product payload with `translations.*.language` resolution + slug uniqueness with update-exemption), error codes/lang, actions (82 total; admin majority here), thin controllers, transformers.
2. Product family: create/update with full variant matrix (options→values→variants generation/updates as implemented — read the actions carefully; the variant-resolution algorithm is the heart), image attach/order, category assignment, translation upserts.
3. Category family: nested create/update/delete with re-parent constraints; slug per language.
4. Options family: option + values CRUD, translation payloads, re-use guards (option in use by variants — error parity).
5. Bulk/list endpoints: whatever admin list routes exist (QueryService-driven — filter/sort param parity from F's extraction).
6. **Gateways:** implement CatalogGateway contract impl (`variantExists`, `getProductSlugForVariant`, derived DTO flags like `is_payable` — full list from B's gateway catalog).
7. **Events:** every cross-module event from B's catalog (product.created/updated, variant stock-adjacent, category events) as contract events dispatched from the same action points as Laravel.
8. **Transfer (R2-04 — Catalog's special case):** per `apps/backend/docs/transfer.md`, Catalog is a **separate pre-standard implementation** (`catalog/admin/data/*` surface, remap ledger for other modules' catalog refs) — port it AS IS (own endpoints + remap ledger), and **do NOT register it in the standard participant registry** (unifying it with the standard would be an owner-approved contract change, not this port's call).
9. Loop 14 matrix — the big one: per family happy/validation/permission/not-found; multi-language duplicate slug errors; variant matrix edge cases (duplicate option combos — error parity); QueryService filter/sort/pagination on product+category lists vs Laravel.
10. Loop 15–16 (contracts regen incl. admin schemas; ported log with deviations).

## Verification

- Parity matrix green for all admin catalog routes; schema unchanged (P owns it).
- Events observable via a harness listener fixture (dispatch on create → recorded).

## Acceptance criteria

- [ ] All admin catalog routes ported with identical names/permissions; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
