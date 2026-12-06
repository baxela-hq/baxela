# E3 implementation record — commerce page types (product/category layouts)

Branch `feat/e3-commerce-page-types` (from `feat/e2-admin-integration` tip
`17b1e43b`). Implemented overnight by the reviewer session. With E3 the
Template Builder roadmap (E1 home → E2 embed → E3 commerce types) is
**complete**: a store can now lay out its product and category pages with
the same editor, blocks and binding pipeline as CMS pages — the plan's own
deferred list item ("templates for product and category pages").

## What was built

### Backend (Builder + Core)

- **New layout owner kind `page_type`**: `LayoutOwnerKind::PageType`,
  `LayoutOwner::pageType()`, `LayoutTarget::pageTypeLanguage()` —
  language-scoped like a page, so the existing partial unique index and
  gateway paths cover it unchanged.
- **`builder_page_types`** (migration `2026_12_07_000001`): one row per
  (store, type), unique — `product` | `category`. Created **lazily under
  the owner lock** on first save; the row id is the layout owner id.
  Existing PostgreSQL databases get their enum/owner-lang CHECK
  constraints rebuilt by the same migration; fresh databases get the
  extended clauses from the original builder-tables migration (edited in
  place — this is pre-production, no shipped databases exist beyond dev).
- **Admin endpoints** (Builder module, `builder.admin.*` wildcard covers
  permissions): `GET/PUT /builder/admin/page-types/{type}/layouts/{language}`
  — the exact decoder/revision/media contract of the page layout pair
  (§4.5 step 6, J17 409 semantics), owner row locked first per §5.2.
- **Public endpoint**: `GET /builder/public/page-types/{type}/layouts/{language}`
  (the Builder module's first public route file) — same
  {revision, layout, media} envelope for the storefront; tenant resolves
  from the host like every public binding source. A type never edited
  answers revision 0 + null layout.

### Contracts + block kit

- **Context providers** (new §3.4 concept): `context.product` and
  `context.category-products` manifests — same output contract as
  `catalog.products` items, **no endpoint**: the host hands the page's own
  data to `resolveBindings` via the new `contextSources` argument; the
  resolver validates outputs identically and never fetches. A context
  provider with no host data resolves `unavailable/no_context` (the editor
  preview's honest fallback). `query: {}` explicitly in the manifests —
  the validator treats a missing query key as an unknown provider.
- **`product-detail` block** (10th first-party block): renders the bound
  product (image, title, price + compare-through, description) with
  ProductGrid's fallback semantics.
- **`product-grid` slot widened**: `products` now accepts
  `catalog.products` **or** `context.category-products` (identical item
  contract) — that is the category page's product source.
- Projections regenerated on both sides (`pnpm --filter @baxela/block-kit
  generate`, `php artisan builder:sync-manifests`).

### Storefront

- `fetchPageTypeLayout(type, language)`: absent **or cleared-to-empty**
  layout → null → the coded page renders (the merchant's way back — no
  unset endpoint in E3, documented below).
- **Product route**: a saved layout replaces the coded product page; the
  product itself is completed to the item contract (`image_url` from
  `images[]`, optional `created_at` filled) and travels as
  `context.product`. Metadata stays product-driven.
- **Products listing**: with a `?category=` filter active and a saved
  category layout, the layout replaces the coded listing; the
  category-filtered products travel as `context.category-products`.
  Unfiltered browse always renders the coded page.

### Builder

- `/page-types/{type}/edit?lang=&embed=` — the same EditorShell with a
  new `pageType` target kind; the pages list gains a "Page types" section
  (Product page / Category page).

## Gate evidence

| Check | Result |
|---|---|
| `composer analyse` / `pint Modules/Builder Modules/Core` | ✅ clean / ✅ |
| `PageTypeLayoutTest` SQLite / PostgreSQL | ✅ 7 passed / 7 passed (never-edited shape, unknown type/language 404, lazy owner row, stale-revision 409, type/language independence, public resolution, public null-before-save) |
| block-kit vitest (full) | ✅ 153 passed (incl. context-source resolve, no_context fallback, manifest regeneration) |
| blocks vitest (full) | ✅ 10 passed (incl. product-detail render + fallback) |
| builder `tsc` + vitest (full) | ✅ / ✅ 51 passed |
| storefront eslint (touched) + `next build` | ✅ / ✅ exit 0 |
| **Live, product**: layout with hero + product-detail saved via API → `/en/products/{slug}` | ✅ renders "Now viewing / Multipack of 5 - T-shirt / $10.00 / <description>" from the context binding |
| **Live, category**: layout with hero + bound grid → `/en/products?category=mens-fashion` | ✅ renders hero + "In this category" grid with the category's products |
| **Live, fallback**: both layouts cleared to zero blocks | ✅ coded pages return (proper product title, coded listing) |
| Dev stack | migration applied to dev PostgreSQL; builder/admin/storefront containers current |

## Notes for review

- **Detail→item contract completion**: the product detail resource omits
  `image_url` (uses `images[]`) and `created_at`; the storefront route
  completes the context item to the catalog item contract. The probe that
  found this (`output.missing_key`) is deleted; the behavior is covered
  by the live verification above, not a test — a future round may pin it.
- **No unset endpoint**: clearing a page-type layout (zero blocks) is the
  documented way back to the coded page. A dedicated delete endpoint +
  confirmation UI is a candidate for a later round, mirroring page layout
  semantics if one ever ships there.
- **Category layout replaces the listing wholesale** — filters/sort UI do
  not exist in layout mode (the merchant's explicit choice, same
  semantics as the E1 designated home). An "above the filters" mode would
  need a new insertion contract.
- **Editor preview**: context providers show their fallbacks in the
  builder preview (`no_context`) — live context exists only on the
  storefront. Sample-data injection is a candidate follow-up.
- The stale `/var/contracts` bind-mount that broke `builder:sync-manifests`
  and the J18 fixture test was an app-container mount glitch —
  `docker compose up -d --force-recreate app` fixed it. The J18
  "container-only" classification in the E1-b note had this as its root
  cause.
- Pushes remain blocked by the GitHub SSH access issue (unchanged since
  E1); all three phase branches sit locally: `feat/e1-home-page`,
  `feat/e2-admin-integration`, `feat/e3-commerce-page-types` (stacked).

## Roadmap status

E1 ✅ (home designation) · E2 ✅ (SSO + embedded editor) · E3 ✅ (commerce
page types). The Template-Builder E-series is complete. The plan's
deferred list still carries future candidates (marketplace browsing, paid
blocks, staged publishing, npm SDK, …) — none scheduled.
