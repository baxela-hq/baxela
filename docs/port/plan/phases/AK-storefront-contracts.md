# Phase AK — Storefront app rewiring to generated contracts

Written against MASTER v0.3 · Track: Frontends · Executor: agent (conventions per `apps/storefront/AGENTS.md`) · Depends on: I, R, L, N, O, S, Y public surfaces (+M for media URLs) · Parallel with: AJ batches

## Goal

Same as AJ for `apps/storefront`: replace ~128 hand-mirrored types with `@baxela/contracts` imports; smaller surface but storefront-facing correctness (public API shapes, SEO fields) matters most here.

## Steps

1. Inventory the mirrored types (catalog-heavy by nature) → batch plan (catalog first after R, then content/menu, cart/checkout after S/Y).
2. Batches per AJ's pattern: swap → resolve mismatch (hand-mirror presumed stale; real backend bugs → tickets to owning phase) → build/typecheck → manual smoke of the flow against Nest (storefront dev server, env-switched base URL, seeded tenant with storefront host headers — the parity harness's tenant fixtures make this reproducible).
3. Realtime: if OQ-7 chose client swap, complete the storefront's socket.io-client migration here (AG did the surgical part).
4. Drift alarm wired into storefront build; final grep for dead mirrors; full build green.
5. SEO-sensitive checks: page/meta/hreflang payload consumers verified against the N-content specs (b2).

## Verification

- Storefront dev server against Nest: home → category → product → add-to-cart → checkout happy path manually exercised by the owner; failures ticketed.

## Acceptance criteria

- [ ] All batches merged; zero dead mirrors; drift alarm wired; happy-path smoke green.

## Ported log

(executing agent fills this in.)
