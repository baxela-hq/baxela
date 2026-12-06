# Phase O — Menu module

Written against MASTER v0.3 · Track: Platform β · Executor: agent · Depends on: N (runtime page references; can start data-layer during N's tail), K for admin-route specs (skip/unskip rule) · Parallel with: P tail

## Goal

Port Menu (2,519 prod LOC, 16 controllers, 15 actions, 4 models, 4 migrations, 2 requests, 16 routes): menu + menu-item trees, nesting/ordering, target resolution (pages/categories/URLs), storefront nav endpoints.

Laravel source: `apps/backend/Modules/Menu/**`.

## Steps

1. Loop 0–4: menu tables (tenant-scoped), tree representation exactly as implemented (adjacency/nested — read models first; replicate constraints), ordering columns and sibling-order semantics.
2. Item target types (page/category/custom URL): resolution via gateways/events (no direct Content/Catalog entity imports — B's catalog shows the allowed path).
3. CRUD + reorder/move routes (16) via loop 5–13; validation errors for cycles/depth limits if present.
4. Public storefront menu-tree endpoint(s): payload shape incl. resolved targets per language.
5. **Transfer (R2-04):** port Menu's standard participant in THIS phase — loop step 11b.
6. Loop 14 matrix: tree CRUD happy/error, reorder semantics, public tree shape, tenant isolation, permission denials.
7. Loop 15–16.

## Verification

- Parity matrix green incl. public tree spec against a seeded menu; schema allow-list shrinks.

## Acceptance criteria

- [ ] Tree/order semantics parity proven; matrix green.

## Ported log

(executing agent fills this in.)
