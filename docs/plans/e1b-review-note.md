# E1-b implementation record — home page on the storefront + designation UI

Branch `feat/e1-home-page`, on top of E1-a (`aea68b18`). Implemented directly by
the reviewer session per the owner's workflow change. E1 is now complete:
the merchant can designate any CMS page as the store's homepage and edit it in
the builder; with nothing designated, the coded marketing homepage renders.

## What was built

### Storefront

- **`components/cms-layout-pipeline.tsx`** (new): the shared §9.1 pipeline
  (parseDocument → resolveBindings → BlockRenderer with the money context,
  media map, store name) extracted from the pages route, plus `LegacyParagraphs`
  for pages without a saved layout. Both routes now render through it.
- **`components/home-coded.tsx`** (new): the coded homepage, extracted verbatim
  from the old `(shop)/page.tsx` — the §7.2 fallback, untouched marketing copy.
- **`app/[locale]/(shop)/page.tsx`**: `fetchHome()` calls `/content/public/home`
  (any failure → null). A designated home renders its layout **full-width** (a
  layout's blocks own their container, like the coded sections) plus legacy
  paragraphs; `generateMetadata` uses the home page's title/description, else
  the store settings. No designation → `<CodedHomepage />`.
- **`app/[locale]/(shop)/pages/[slug]/page.tsx`**: refactored onto the shared
  pipeline (no behavior change).

### Backend (beyond E1-a)

- **`PATCH /admin/pages/{id}/home`** (`SetHomePageController` + action +
  `PageHomeRequest {is_home: required bool}`): the dedicated designation
  toggle. The E1-a plan routed the toggle through the update path, but that
  path requires `status` + `translations` and **re-creates every translation** —
  unusable for a list-row flip. The module already had the dedicated
  `PATCH /pages/{id}/status` precedent; this mirrors it (same locking order,
  previous home cleared in the same transaction). Permission: derived from the
  route name, covered by the existing `content.admin.*` owner wildcard —
  `SyncPermissionsAction` reads routes, so nothing to seed.
- **`ListPageAction` selects `is_home`** — an E1-a gap caught live: the list
  selects explicit columns and reported every page as not-home, so the admin
  badge never rendered. Regression test added (`the admin list carries the
  designation`).
- **Migration `down()` fixed**: the partial index is raw SQL, and SQLite
  refuses `drop column is_home` while an index still references it — the index
  is dropped first now. This was the root cause of the 6 IdempotencyCheck
  failures in the E1-a full-suite run. Verified by fresh up→down on a scratch
  SQLite database and a one-batch down→up on the dev PostgreSQL database.
- HomePageTest grew to **13 tests** (endpoint set/move/clear, flagless 422,
  list-carries-flag).

### Admin

- **"Set as homepage" / "Remove as homepage"** row action (label flips with
  the row's flag) in the pages table dropdown, wired to `setHomePage` →
  `useSetHomePage` (toast + list invalidation), following the languages
  `Switch` partial-PATCH pattern.
- **Homepage badge** beside the status pill in the same column.
- `pageSchema.is_home`; strings in all **6 locales** (`en ar de es fr fa`):
  two actions, two toasts, one label.

### Builder

- The pages list badges the designated home (`BuilderPage.is_home` typed;
  the list already reads the admin endpoint).

## Gate evidence

| Check | Result |
|---|---|
| `composer analyse` | ✅ clean (baseline count for the HomePageTest Pest pattern 11 → 15, surgical edit — nothing else touched) |
| `pint Modules/Content` | ✅ 228 files |
| `HomePageTest` SQLite / PostgreSQL | ✅ 13 passed / 13 passed |
| IdempotencyCheck after the down() fix | exercised via direct migrate up→down on both engines (the 6 cases are PostgreSQL-gated and skip on the SQLite plane) |
| Admin `tsc -b` | ✅ clean |
| Admin eslint (pages feature) | ✅ 0 errors (2 pre-existing react-hooks warnings in `form.tsx`, untouched) |
| Builder `tsc --noEmit` + eslint (touched files) | ✅ clean |
| Storefront eslint + `next build` | ✅ clean / ✅ builds |
| Live: designate page 7 → `/en` | ✅ renders its layout full-width (hero "Edited live in the browser demo", product grid, FAQ, newsletter, legacy paragraphs); `<title>` follows the page |
| Live: un-designate → `/en` | ✅ coded homepage returns ("Everyday essentials, built to last"), title from store settings |
| Browser: admin UI | ✅ set → badge appears; remove → toast "This page is no longer the homepage." and badge clears, list refetches in place |

## Notes for review

- **33 full-suite failures from the E1-a gate, classified**: 6 were mine (the
  migration `down()`, fixed and verified above); 1 is container-only —
  PageLayoutTest J18 reads `contracts/fixtures/.../identity-probe.json` via
  `base_path('../../contracts')`, which resolves to `/contracts` inside the app
  container (not mounted; the file exists in the repo); the remaining 26 are in
  modules E1-a never touched (the Content+Core scoped run passes 408/415 with
  only the classified failures). Recommend a separate cleanup round for the
  fixture path and the other modules' failures.
- **Debug leftovers flagged, not touched** (out of scope for this branch):
  `PermissionMiddleware.php` writes `/tmp/pm.log` on its deny paths.
- The dev storefront's `fetchSettings` ReferenceError during E1-b (missing
  import in the extracted pipeline) was caught by the live check and fixed; a
  `next build` alone would not have caught it (module-scope reference only
  fails at render).
- E2 (admin SSO + editor embed) is next per the roadmap.
