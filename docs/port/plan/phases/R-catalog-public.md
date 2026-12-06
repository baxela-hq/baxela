# Phase R — Catalog III: public & user APIs

Written against MASTER v0.3 · Track: Catalog δ · Executor: agent · Depends on: Q (K for user-route specs — skip/unskip rule) · Parallel with: commerce ε (S consumes CatalogGateway from Q, not R's HTTP surface — R2-02)

## Goal

Port the public/user half of Catalog: storefront product listing/filtering/detail, per-language slug resolution, variant resolution for purchase, user-facing catalog interactions (favorites/recently-viewed if present — follow the route inventory), and search hooks (stubs consumed by AE).

Laravel source: `apps/backend/Modules/Catalog/app/{Actions/{Public,User},Http/**/{Public,User},Transformers/{Public,User}}`, `routes/api/{public,user}.php`.

## Steps

1. Loop 1–13 for the public/user surface: list endpoints with filters (QueryService params the storefront actually sends — check `apps/storefront` usage too), product detail by slug per language, category trees/browsing, variant selection payloads, pricing-adjacent flags (`is_payable` etc. via gateways).
2. Visibility rules: hidden/inactive products, unpublished categories, draft translations — replicate scoping exactly (this is storefront-critical).
3. Search hooks: wherever Catalog calls Scout/Meilisearch today (inventory from B; scout config was absent on 2026-12-05 — if truly dormant, define the hook interface with a no-op impl and note it for AE).
4. User-audience routes per inventory (auth guard from K).
5. Loop 14 matrix: listing filter/sort/pagination parity (multiple filter combos), detail-by-slug per language (incl. fallback language behavior), visibility exclusions, variant resolution, auth-boundary errors.
6. Loop 15–16. Catalog fully ported — MASTER §12 freeze table notes Q/R completion.

## Verification

- Parity matrix green incl. storefront-real query-param cases (pull 3–5 real URLs from storefront code as specs).
- Contracts regen now includes public catalog — storefront types exist for AK.

## Acceptance criteria

- [ ] All public/user catalog routes ported; matrix green; search hooks stubbed per reality.

## Ported log

(executing agent fills this in.)
