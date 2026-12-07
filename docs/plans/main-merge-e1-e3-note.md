# Note for parallel sessions — main now contains the E1–E3 Template-Builder stack

**2026-12-07.** `main` was fast-forwarded to `integration/e3-main` (tip
`9eeb5c6b`): the Template-Builder extension phases E1–E3 merged with the
Carousel work that had already landed. **If your session has uncommitted work
or a branch based on an older main, read the "what you must do" list.**

## What landed (24 commits)

- **E1 (home page)**: `is_home` designation on CMS pages, public
  `/content/public/home`, storefront `/` renders the designated page with the
  coded homepage as fallback; admin "Set as homepage" action + badge.
- **E2 (admin SSO + embed)**: one-time builder SSO tickets
  (`auth/public/auth/sso/builder-ticket/redeem`, Redis-backed, single-use),
  admin route `/content/pages/:id/edit-layout` embeds the builder editor via
  iframe; builder `/sso` redeem route, `BUILDER_FRAME_ANCESTORS` CSP env,
  `?embed=1` chrome.
- **E3 (commerce page types)**: `page_type` layout owner kind,
  `builder_page_types` table (product/category, per store, per language),
  `builder/admin/page-types/{type}/layouts/{language}` + public endpoint,
  context binding providers (`context.product`, `context.category-products`),
  `product-detail` block, `product-grid` accepts the context source;
  storefront product/category pages render type layouts with coded fallback.
- Contracts: 2 new binding manifests + 1 block manifest; **both projections
  regenerated** (`pnpm --filter @baxela/block-kit generate`,
  `php artisan builder:sync-manifests`).

## What you must do

1. **Rebase/merge the new main before continuing** — especially before your
   next commit. `apps/admin/src/routeTree.gen.ts` now contains **both** the
   carousel routes **and** `edit-layout`; if your working tree has local
   modifications to it, discard them and let the generator rebuild it
   (`vite dev`/`build` regenerates) — do not hand-merge the generated file.
2. **`phpstan-baseline.neon` moved**: E2/E3 bumped the HomePageTest
   Pest-pattern counts (11→16). If you added baseline entries on an older
   base, re-run `composer analyse` after rebasing and re-apply only what is
   still needed.
3. **Dev stack changes** (already applied to the running stack):
   - the app container was force-recreated — the previously stale
     `/var/contracts` bind mount is fixed; `builder:sync-manifests` and the
     J18 fixture test work again;
   - dev PostgreSQL migrated: `content_pages.is_home` (E1) and
     `builder_page_types` + the `page_type` owner constraints (E3);
   - `docker-compose.yml`: `BUILDER_FRAME_ANCESTORS` defaults to the admin
     origin in the develop stack.
4. **Do not re-merge** `feat/e1-home-page`, `feat/e2-admin-integration`,
   `feat/e3-commerce-page-types`, or `integration/e3-main` — all are
   ancestors of main now. The branches are left on origin for reference;
   deleting them is the owner's call.

## Merge verification (evidence)

- `main` ∪ E-stack merged with zero conflicts (69fbe819), route tree
  regenerated (9eeb5c6b).
- Admin `tsc -b && vite build` green on the integrated tree.
- Full backend Pest suite on the integrated tree: **2012 passed, 52 skipped
  (PostgreSQL-gated), 1 failed** — a Media lock-timing test that passes
  consistently in isolation on both pure main and the integrated tree
  (flake under load, not a regression).
- Storefront/builder/packages untouched by the merge; overnight gates green
  (round notes: `docs/plans/e1*-review-note.md`, `e2-review-note.md`,
  `e3-review-note.md`).
