# Carousel module — architecture and implementation plan (rev 2)

**Created:** 2026-12-05 · **Revised:** 2026-12-06 (answers review v1, 8.2/10, C1–C18 + M1–M10)
**Status:** implemented 2026-12-07 on `feat/e1-home-page` (alongside the home-page task; no
commits — file-level coordination only). See §14 for the as-built deviations.

Scope settled with the owner before review: module `Carousel`; `Carousel` is the container
(like Menu), `CarouselSlide` is one banner (like MenuLink); slide extras = url + target,
per-slide on/off, alt text, CTA button text; public API only (no storefront rendering);
seeder yes, store export/import no.

---

## 1. Context

There is no way to manage rotating banners today: the storefront home page ships a static
hero image (`apps/storefront/app/[locale]/(shop)/page.tsx`), and no carousel/slider/banner
code exists anywhere in the repo. The name `Carousel`, the table prefix `carousel_` and the
route prefix `carousel` are unused (the unapproved template-builder plan reserves only
`Builder`/`builder`).

This adds a **Carousel** backend module modelled on `Modules/Menu`, admin pages modelled on
`features/menu/{menus,menu-links}`, a public read endpoint for the future storefront, and an
idempotent demo seeder.

### Sources verified for the mirroring (review C13)

The plan is written against the actual sources, read in full during exploration — not
against assumptions:

- Backend: `apps/backend/Modules/Menu/**` (all Actions, Requests, controllers, resources,
  routes, migrations, models, seeder, tests), `Modules/Catalog/app/Actions/Admin/Brand/*`
  (media reference protocol), `Modules/Core/app/Support/Media/MediaReferenceLocks.php`,
  `Modules/Core/app/Contracts/Gateways/Media/*`, `bootstrap/app.php`,
  `Modules/Core/app/Http/Middleware/ResolveTenant.php`,
  `Modules/Core/app/Support/Tenancy/TenantTableInventory.php`,
  `Modules/Auth/app/Gateways/AccessGateway.php`.
- Admin: `apps/admin/src/features/menu/{menus,menu-links}/**` (every file),
  `features/catalog/brands/components/mutate-drawer.tsx` (image picker block),
  `features/media/components/media-picker-dialog.tsx`, `features/media/data/schema.ts`
  (`getMediaReference`), `shared/lib/media-url.ts`,
  `routes/_authenticated/audit/logs/index.tsx` (`beforeLoad` permission gate),
  `components/layout/data/sidebar-data.ts`.

The earlier disclaimer ("the live page was not opened") referred to browser-clicking
`http://localhost:5173/menu/menus`; the code-level inspection was done. Verification below
adds a click-through of the new pages anyway.

---

## 2. Data model

| Table | Columns |
|---|---|
| `carousel_carousels` | `tenant_id`, `slug` (unique per tenant — storefront lookup key, e.g. `home-hero`), `is_active`, timestamps |
| `carousel_carousel_translations` | `carousel_id`, `language_id`, `title`, `description` |
| `carousel_slides` | `carousel_id`, `position` (`unsignedInteger`, nullable — semantics in §5), `is_active`, `image_media_id`, `image_url` (string 500), `url` (nullable, string 500), `target` (nullable enum `_self`/`_blank`), timestamps |
| `carousel_slide_translations` | `slide_id`, `language_id`, `title`, `description`, `button_text`, `alt_text` |

Tenancy rules (Menu's, minus its four known quirks):

- Every table: `tenant_id` `unsignedBigInteger` NOT NULL + plain index, no FK to tenants,
  no default; `TenantScopedTrait` on all four models (tenant-stamped, never fillable).
- **Composite** `(tenant_id, carousel_id)` / `(tenant_id, slide_id)` FKs referencing the
  parent's `(tenant_id, id)` unique, `cascadeOnDelete`, on **both** child tables (Menu's
  `menu_menu_translations` single-column FK is not copied). A slide therefore cannot
  reference another tenant's carousel at the DB level, and a carousel delete cascades
  slides and both translation tables.
- Every index explicitly named, ≤ 58 chars (Menu's un-prefixed `menu_id_language_id`
  names are not copied; PostgreSQL index names are schema-global).
- Natural-key uniques: `(tenant_id, slug)` on carousels (M1); `(carousel_id, language_id)`
  and `(slide_id, language_id)` on the translation tables.
- `language_id` and `image_media_id` carry no FK (repo convention: language ids come from
  the Core gateway; media references are plain columns per Brand/Page/Post).
- **No unique on `(carousel_id, position)`** (review C2): atomicity comes from the reorder
  transaction + parent-row lock, not a constraint that breaks mid-flight swaps.

Image columns follow the Brand/Page convention: `image_media_id` + `image_url`, where
`image_url` stores the **host-independent storage key** (multi-tenancy §6.4), derived
server-side from the media row (§5) — never a client-trusted free-text URL.

---

## 3. API surface

Prefix `api/v1/carousel`; route names `carousel.{audience}.*`; permission = route name
minus `api.`.

### Admin (`auth:sanctum` + `PermissionMiddleware`)

| Method | Path | Name suffix |
|---|---|---|
| GET / POST | `/carousels` | `admin.carousels.list` / `.create` |
| GET / PATCH / DELETE | `/carousels/{id}` | `admin.carousels.show` / `.update` / `.delete` |
| **PATCH** | **`/carousels/{id}/slides/reorder`** | **`admin.slides.reorder`** (review C2) |
| GET / POST | `/carousels/{id}/slides` | `admin.slides.list` / `.create` |
| GET / PATCH / DELETE | `/carousels/{id}/slides/{slideId}` | `admin.slides.show` / `.update` / `.delete` |

The `reorder` route is registered **before** the `{slideId}` routes so the literal segment
is never captured as an id.

### Public (no auth/permission middleware — see §4 for the tenant lifecycle)

| Endpoint | Contract (review C10) |
|---|---|
| `GET /public/carousels` | Active carousels of the resolved tenant as **summaries**: `{id, slug, is_active, title}`. Unpaginated (a store has a handful). |
| `GET /public/carousels/{slug}` | One active carousel by tenant-scoped slug, with slides: `{id, slug, is_active, title, slides: [{id, position, image_url, url, target, title, description, button_text, alt_text}]}` — active slides only, `position ASC, id ASC`. Unknown or inactive slug → 404. |

Public contract details:

- **Language** (C10/C18): `Accept-Language` via `ResolvesPublicLanguage` with
  `PicksTranslation` fallback to the store default, exactly like Menu's public resources.
  A missing translation renders `null` fields, never another language's content.
- **Slides with a deleted media file are still included** (the stored reference is
  emitted; the value is data, not a liveness probe). Rendering fallback is the
  storefront's concern. Inactive slides and inactive carousels are always excluded.
- **No admin-only data leaks**: no `image_media_id`, no `translations[]` arrays, no
  timestamps in public output.
- **`image_url` semantics** (C12): a host-independent storage key resolved by prefixing
  `/storage/` on the API origin — the same contract as public Brand/Page/Post resources
  and the admin's `resolveMediaUrl`. `image_media_id` is intentionally absent, so the key
  alone is sufficient.
- **Caching** (C11): deliberately deferred, documented here. Like Menu, the storefront
  fetches per request; if a cache is added later it must key on `tenant_id + slug +
  locale` and be invalidated by every carousel/slide mutation — an incomplete cache is
  worse than none.

---

## 4. Tenant resolution for public routes (review C1)

"Middleware: none" meant *no authentication/permission middleware*. The tenant lifecycle
is global and stays in force, verified in source:

- `bootstrap/app.php` prepends `ResolveTenant::class` to the middleware priority list
  (right after `HandlePrecognitiveRequests`), so it runs **before route-matched middleware
  on every request** — public routes included. `NormalizeTenantRequest` (appended, global)
  settles the Host first.
- Audience comes from the route name's third segment (`carousel.public.*` → `public`).
  Unclassified API routes fail closed.
- For `public`: tenant = `X-Tenant-Host` header → the request Host → dev fallback hosts →
  default tenant. **`X-Tenant-Id` is honored for the `admin` audience only** — an
  anonymous client cannot name a tenant id on a public route, and admin routes carrying
  it still require Sanctum auth + membership + permission.
- Unresolvable/unservable tenant → `TenantNotFoundException` — no data from any tenant.
- All Carousel reads/writes go through `TenantScopedTrait` models, so the global scope
  applies after resolution.

Tests must cover public tenant isolation (§10), not just authenticated admin requests.

---

## 5. Ordering, media lifecycle, and validation rules

### Position semantics (review C5 / M3 / M5)

- Positions start at **1**; validation `nullable|integer|min:1`. Zero is invalid.
- **Create**: absent/null position → append as `max(position) + 1` (1 for the first
  slide), assigned inside the create transaction after a `lockForUpdate` on the parent
  carousel row (serialization point shared with reorder, per C2).
- **Update**: the fixed-shape payload always carries the current position; null means
  "keep current" (never "reset"). Repositioning happens through the reorder endpoint.
- Deterministic order everywhere: `position ASC, id ASC`. The sort dialog renumbers
  the full set 1..N.
- Column is `unsignedInteger` (≈4.3 billion headroom); no artificial slide cap in v1 —
  documented rather than silently restrictive.

### Atomic reorder (review C2)

`ReorderCarouselSlidesAction::handle(string $carouselId, array $slideIds)`:

1. `Carousel::query()->findOrFail($carouselId)` (tenant-scoped) — 404 when unknown.
2. Read the carousel's slide ids; require the submitted list to be **exactly the current
   set** — same ids, no duplicates, none missing, none foreign (a foreign or stale id
   → 422 `carousel.slide.reorder_mismatch`). This is the complete-set contract: the
   client submits the new order of *all* slides.
3. Transaction: `lockForUpdate()` the carousel row, re-read the slide id set inside the
   lock (guards concurrent create/delete; a mismatch after re-read → 422), then apply
   `position = index + 1` per slide. Commit.
4. Return `204 No Content`. **No media locks are taken** (C4).
5. Events after commit (C17): one `CarouselSlideUpdatedEvent` per slide whose position
   actually changed — bounded by the slide count, consistent with Menu's per-link PATCH
   behavior, no seventh event type.

The admin's `useReorderSlides` becomes a single PATCH to this endpoint (C16: no partial
application, no client-side multi-request window).

### Media reference lifecycle (review C4)

- Request shape (fixed, no `sometimes`): `image_media_id` required integer, `image_url`
  required string max 500. **The action derives the stored `image_url` from the media
  row** (`MediaGatewayInterface::findById()` → `MediaDto->path`) and overwrites the
  client value, so the pair always describes the same asset — a mismatched free-text URL
  cannot be stored.
- **New reference must exist in the current tenant**: `findById` returns null for a
  missing *or cross-tenant* id (Media is `TenantScopedTrait`) → 422
  `carousel.slide.invalid_image`. This is the "newly chosen image must exist" rule.
- **Lock policy** (the template-builder F39 rule, applied here first):
  - Create → `MediaReferenceLocks::forIds($media, [$newId], …)`.
  - Update with an **unchanged** `image_media_id` → **no media lock and no gateway
    call**: title/description/url/target/active/position edits never touch the lock, so
    a missing stored image cannot block them.
  - Update with a **changed** id → lock `[$newId]` plus `[$oldId]` **only if the old
    media row still exists** (probe with `findById`; a vanished image has nothing left
    to protect). The replacement itself is validated as above.
  - Reorder → never locks media.
- An admin can therefore always repair a broken slide: edit other fields, or replace the
  image (the old id being gone is tolerated by design).

### URL validation (review C3 / M2)

`url`: nullable, max 500. A module-local rule `CarouselUrlRule` (Menu's
`NullableExactFilter` is the precedent for module-local support classes; no such rule
exists in Core — webhooks use Laravel's absolute-only `url` validator):

- Accepted: relative paths beginning with a single `/` (query strings and fragments
  allowed), and absolute `http://` / `https://` URLs.
- Rejected: every other scheme — `javascript:`, `data:`, `mailto:`, protocol-relative
  `//example.com`, bare `example.com`, whitespace/control characters.

`target` semantics: nullable enum `_self`/`_blank`; must be null when `url` is null
(cross-field check in the request). Default when a url exists and target is omitted is
null = storefront default (`_self`). Contract note for the future renderer: links with
`target=_blank` must render `rel="noopener noreferrer"`.

### Parent ownership and immutability (review C6 + extras)

- Every slide operation (show/update/delete/reorder/create) constrains all three keys:
  tenant via the global scope, `carousel_id` via `where(...)->findOrFail($slideId)`.
  A slide id from another carousel — same tenant or not — 404s.
- `carousel_id` is **not a request key at all**; the nested route determines the parent,
  so slides cannot be moved between carousels through an update (immutable by
  construction).
- Carousel delete cascades slides + both translation tables at the DB level; the admin
  delete dialog carries a help text ("Deleting a carousel also deletes all of its
  slides") mirroring MenuLink's `delete_subtree` pattern.

---

## 6. Backend module — `apps/backend/Modules/Carousel`

Scaffold with `php artisan module:make Carousel`, trim to Menu's layout (no
Gateways/DTOs/Repositories/Transfer).

- **Schemas** — `Schemas/Module.php` (`NAME='Carousel'`, `NAME_LOWER='carousel'`,
  `DB_PREFIX='carousel_'`, `ROUTE_PREFIX='carousel'`); `Carousel/{CarouselSchema,
  CarouselTranslationSchema}`, `CarouselSlide/{CarouselSlideSchema,
  CarouselSlideTranslationSchema, CarouselSlideTargetEnum}`; constants from
  `PkAndTimestampsTrait` / `TenantColumn`.
- **Migrations** (review C7) — explicit creation sequence via distinct suffixes, all
  sorting before Core's `2026_11_27_000001_create_tenant_id_immutability_triggers.php`
  (which throws on a listed-but-missing table; precedent
  `Modules/Media/.../2026_11_27_000000_create_media_coordination_tables.php`):
  1. `2026_11_27_000000_create_carousels_table.php`
  2. `2026_11_27_000001_create_carousel_translations_table.php`
  3. `2026_11_27_000002_create_slides_table.php`
  4. `2026_11_27_000003_create_slide_translations_table.php`
  5. `2026_12_05_000001_create_carousel_tenant_immutability_triggers.php` — idempotent
     `DROP TRIGGER IF EXISTS` + `CREATE TRIGGER` on the four tables, driver-branched
     (pgsql/sqlite) like the Core migration, for databases where Core's already ran.
     `down()` drops the triggers; the create migrations' `down()` drops the tables.
- **Models** — `Carousel`, `CarouselTranslation`, `CarouselSlide`,
  `CarouselSlideTranslation` + four factories (copy Menu's; no tree relations —
  `slides()` hasMany, `carousel()` belongsTo, `translations()` hasMany).
- **Requests** — one per entity, shared by create and update, `ResolvesLanguagesTrait`:
  - `CarouselRequest`: `slug` required, max 255, `^[a-z0-9]+(?:-[a-z0-9]+)*$`,
    `ScopedUnique(carousels, slug, id?)`; `is_active` required boolean; translations
    `title` required max 255, `description` nullable; language codes `distinct` +
    `Rule::in(active languages)` (duplicate languages → 422, C18).
  - `CarouselSlideRequest`: per §5 — position, is_active, image pair, url + rule,
    target + cross-field check, translations (title required; description, button_text,
    alt_text nullable).
  - `ReorderCarouselSlidesRequest`: `slides` required, non-empty, array of integers,
    `distinct`.
- **Actions** — `Actions/Admin/Carousel/*` (five, copied from Menu: list with filters
  `slug`, `is_active`, title via `TranslationTitleFilter`; sorts `id`, `slug`,
  `is_active`, `created_at`); `Actions/Admin/CarouselSlide/*` = MenuLink's five minus
  nesting and the circular-move guard, plus the lock/derive policy of §5, plus
  `ReorderCarouselSlidesAction` (§5); `Actions/Public/Carousel/*` (list + show-by-slug,
  active-only eager load: slides where is_active ordered `position, id` with
  translations).
- **Controllers, resources, routes** — invokable controllers; admin and public resource
  classes per §3; `routes/api.php` + `routes/api/{admin,public}.php` (reorder route
  first) + empty `web.php`.
- **Errors** — `ErrorCodeEnum` + exceptions: `carousel.carousel.{creation,update,
  deletion}_failed`, `carousel.slide.{creation,update,deletion}_failed`,
  `carousel.slide.{invalid_image, reorder_mismatch}` (both 422); `lang/{ar,de,en,es,fa,fr}/errors.php`.
- **Events** — six contracts in `Modules/Core/app/Contracts/Events/Carousel/`
  (`Carousel{Created,Updated,Deleted}Event`, `CarouselSlide{Created,Updated,Deleted}Event`),
  dispatched **after commit** with Menu-style scalar payloads (ids, slug, positions —
  no media blobs); reorder reuses `CarouselSlideUpdatedEvent` per moved slide (C17).
  Mapped to `LogAllEvents` in the module's `EventServiceProvider` and to
  `RecordAuditLogListener` in the Audit module.
- **Providers/config** — `CarouselServiceProvider` (copy Menu's translation registration),
  `module.json`, `composer.json`, `config/config.php` (no `transfer` key).

---

## 7. Backend files outside the module

- `modules_statuses.json` — `"Carousel": true`.
- `Modules/Core/app/Support/Tenancy/TenantTableInventory.php` — the four tables in
  `STORE_OWNED`; docs counts **recounted from the inventory** (94 → 98 store-owned),
  never blindly incremented (C8/M9).
- `Modules/Auth/app/Gateways/AccessGateway.php` — `'carousel.admin.*'` in
  `TENANT_OWNER_WILDCARDS` (one module wildcard; the platform surface stays locked —
  wildcards match only the checked name, per the list's design notes).
- `Modules/Audit/app/Providers/EventServiceProvider.php` — six events →
  `RecordAuditLogListener`.
- `phpstan/test-stub.php` — one `@method` line per HelperTrait fixture, in both blocks.
- `apps/backend/AGENTS.md` seed order — `Carousel` after `Menu`.

---

## 8. Admin feature — `apps/admin`

Copy `features/menu/menus/*` → `features/carousel/carousels/*` and
`features/menu/menu-links/*` → `features/carousel/slides/*`, same file anatomy (api,
data/schema + routes, hooks, components, index), renamed Menu→Carousel,
MenuLink→CarouselSlide, `menuId`→`carouselId`; all parent/tree logic dropped
(`buildHierarchy`, `excludeSubtree`, parent column and select). React Query
invalidation, zod forms, `ApiError` → `parseAndToastError`, `pickTranslation`, drawer
lifecycle (`useDialogState` + 500 ms `currentRow` clear) follow the verified Menu
sources listed in §1.

- **Routes** — `routes/_authenticated/carousel/carousels/index.tsx` and
  `routes/_authenticated/carousel/slides/$id/index.tsx`; `routeTree.gen.ts` regenerates.
  Both gated with `beforeLoad` + `hasPermission('carousel.admin.carousels.list'` /
  `'carousel.admin.slides.list')` → `/403` (the newer-module convention, e.g.
  `routes/_authenticated/audit/logs/index.tsx`).
- **Sidebar** — after Menus in `components/layout/data/sidebar-data.ts`:
  `sidebar.carousels`, `/carousel/carousels`, icon `GalleryHorizontalEnd` (lucide
  0.561.0 ships no carousel icon), `permission: 'carousel.admin.carousels.list'`.
- **API** — `carousels.api.ts` (`carousel/admin/carousels`), `slides.api.ts`
  (`carousel/admin/carousels/$id/slides` + `reorder`).
- **Carousels page** — list, sheet create/edit, delete + bulk delete as Menu; the
  location select becomes a `slug` input with help text; row actions Edit / Slides /
  Sort / Delete (`SortDialog` imported from the slides feature, as
  `menus/components/dialogs.tsx` does). Delete dialog carries the cascades-help text (§5).
- **Slides page** — columns: id, image thumbnail (`resolveMediaUrl(image_url)`), title
  (`pickTranslation`), url, target badge, position, is_active; timestamps hidden.
  Drawer = MenuLink's minus the parent select, plus the brands image-picker block
  (`MediaPickerDialog` + `getMediaReference`), url, target select, position,
  `is_active` switch, and language tabs with title / description / button text /
  alt text.
  - **Missing-media recovery (C14)**: the image block renders purely from the stored
    `image_url` key — no media-row dependency. Remove and replace are always available,
    so a broken reference never blocks the drawer; the broken state is visible (failed
    `<img>` with alt text) and repairable.
- **Sort dialog** — copy of `menu-links/components/sort-dialog.tsx`, flattened: one
  `SortableContext`, `arrayMove`, renumber 1..N; always loads **all** slides
  (`useSlidesAll`, per_page 1000), never a filtered subset (C16). Saving = one PATCH to
  the atomic reorder endpoint; save disabled while pending; on error the mutation
  handler invalidates `[CACHE_KEY]` so the dialog rebuilds from server truth (the
  existing rebuild-on-data-change pattern); on success it closes and invalidates.
- **Permission granularity (C15/M10)** — create/update/delete buttons and row actions
  additionally check `hasPermission('carousel.admin.{carousels,slides}.{create,update,
  delete,reorder}')` (webhooks pattern); list permission never implies the others. The
  backend remains authoritative.
- **i18n** — `public/locales/{en,fa,de,fr,es,ar}/carousel/{carousel,slide}.json` plus
  `sidebar.carousels` in the six `shared/layout.json`; kebab-case keys; no `messages.*`
  (reuse `shared/common`); Menu's hardcoded English strings ("Loading languages...",
  "No results.") are i18n'd, not carried over.

---

## 9. Seeder (review C9 — non-destructive)

`CarouselDatabaseSeeder` mirrors `MenuDatabaseSeeder`'s mechanics
(`SeedsDefaultTenant::inDefaultTenant`, language ids via `CoreGatewayInterface`, data
from `Lang::get('carousel::seeder')`) but is **idempotent and non-destructive**:

- Carousel: `firstOrCreate` by slug `home-hero` — an admin-renamed or re-configured
  carousel is never overwritten or deleted.
- Translations: `firstOrCreate` per language — missing ones are filled, existing ones
  (even customized) are left alone.
- Slides: seeded **only when the carousel has zero slides** — never deleted, never
  repositioned, admin-added slides never touched.
- Media: `MediaGatewayInterface::upsertLocal()` (idempotent by target path), images
  under `database/seeders/media/carousels/` — the storefront's own
  `hero-campaign.jpg` plus two photos from `Modules/Catalog/database/seeders/media/products/`
  (in-repo seed assets only; no external licensing, M8).
- Documented divergence from Menu: Menu's seeder is a demo reset whose lang files are
  the source of truth for nav content; carousel is merchant-edited content, so a
  re-run must not behave like a content reset.

`lang/{6}/seeder.php`: one `home-hero` carousel, three slides (title/description/
button/alt per language, one with `url` + `target`).

---

## 10. Bruno, docs, tests

### Bruno

`api/bruno/Carousel/` mirroring `api/bruno/Menu/` (`Admin/Carousel`,
`Admin/CarouselSlide`, one `.bru` per endpoint, plus the reorder request).

### Docs (M9)

- `apps/backend/docs/modules.md` row + module count; `docs/v1/modules.md` section after
  Menu; regenerate `docs/erd` (`php artisan erd:generate`).
- `docs/plans/multi-tenancy.md` §4.4: Carousel row; **recount** store-owned tallies
  from the inventory (94 → 98) and reconcile the total.
- `docs/module-dependency-graph.html`: `python3 scripts/generate-module-graph.py`
  (never hand-edit).

### Pest tests (review §6 matrix, kept slim per backend AGENTS.md)

`tests/Feature/HelperTrait.php` (`baseUrl`, `superAdminUser`, payload builders as
trait methods — never file-level functions) and:

1. Happy path: create carousel + slides, serve public list + show — active only,
   ordered, localized title, storage-key `image_url` (image via `Media::factory()`).
2. Unknown/inactive slug → 404 `http.404`; duplicate slug → 422; malformed slug → 422.
3. URL rule: `javascript:` / `data:` / `//example.com` → 422; `/products?x=1` and
   `https://…` pass; `target` without `url` → 422.
4. Media: unknown and **cross-tenant** `image_media_id` → 422 `invalid_image`;
   `image_url` is the derived storage key, not the client value.
5. Missing-media recovery: delete the media row, then update title / toggle / reorder
   the slide — all succeed; replacing the image works.
6. Reorder: full-set reordering is atomic (positions 1..N after); foreign id, duplicate
   id, partial set → 422 `reorder_mismatch`.
7. Parent ownership: slide of another carousel (same tenant) → 404; other tenant → 404;
   unknown carousel → 404. `carousel_id` absent from payloads (immutable by construction).
8. Tenant isolation on **public** endpoints: tenant A's carousel invisible to a request
   resolved for tenant B (two tenants via the test harness).
9. Cascade: carousel delete removes slides + both translation tables.
10. Translations (C18): duplicate language code → 422; editing one language keeps the
    other; public fallback when the requested locale is missing.
11. Permissions: plain active user → 403 on admin routes; store-owner wildcard reaches
    them (M10).
12. Migration/trigger verification (C7/C8): fresh SQLite + fresh PostgreSQL
    (`migrate:fresh`), existing-install path (the `2026_12_05` trigger migration after
    Core's), `migrate:rollback` then re-migrate, cross-tenant FK insert rejected,
    triggers present on all four tables.

---

## 11. Verification (all local; one heavy command at a time, `nice -n 10`)

1. `composer analyse` — zero new errors beyond `phpstan-baseline.neon`.
2. `composer test -- Modules/Carousel/tests` while iterating; full `composer test`
   (SQLite) and `php scripts/test-pg.php` (PostgreSQL) once.
3. `vendor/bin/pint` on touched paths.
4. Dev stack: `php artisan migrate` (exercises both trigger migrations),
   `php artisan auth:sync-permissions` (adds the reorder permission row), re-run
   `TenantDatabaseSeeder` (grants `carousel.admin.*` to the store-owner role), seed
   Carousel, then seed it **twice** to prove idempotency.
5. Admin: `pnpm build`, `pnpm lint`, `node scripts/check-i18n-parity.mjs`,
   `node scripts/check-i18n-usage.mjs`.
6. Manual click-through (`pnpm dev`): `/carousel/carousels` → create, edit, open
   slides, add a slide with the media picker, drag-reorder (verify order persists
   after reload), toggle, delete; delete a media file then edit that slide's title and
   replace its image; a user without the permission lands on `/403`; a list-only user
   sees no destructive buttons.
7. API spot-checks: `GET /api/v1/carousel/public/carousels/home-hero` returns active
   slides in order with storage-key urls; reorder endpoint rejects a partial set.

---

## 12. Not included / deferred

- Storefront rendering (follow-up; the public endpoint is ready for it; `rel="noopener
  noreferrer"` is recorded in the contract above).
- Store export/import (`CarouselTransfer`).
- Public-endpoint caching (C11 — deferred and documented in §3).
- Slide-count cap (§5 — documented decision, `unsignedInteger` headroom).
- Unrelated pre-existing issue, left as is: `PermissionMiddleware.php:33,41` writes
  debug lines to `/tmp/pm.log` in the deny path.

No commits unless asked; natural split `feat(backend/carousel)`, `docs(backend)`,
`feat(admin/carousel)`, `chore(api)`.

---

## 13. Rev 2 change log (review v1 → this plan)

| Item | Resolution |
|---|---|
| C1 public tenant lifecycle | §4: `ResolveTenant` is global (prepended in `bootstrap/app.php`), public audience resolves via `X-Tenant-Host`/Host/fallbacks, `X-Tenant-Id` is admin-only, unresolvable fails closed; public isolation tested (§10.8). "Middleware: none" reworded. |
| C2 atomic reorder | §5 + §3: `PATCH …/slides/reorder`, complete ordered id set, carousel-row `lockForUpdate`, re-read inside the lock, 422 on any mismatch, 204, no media locks, no `(carousel_id, position)` unique. Route registered before `{slideId}`. |
| C3 URL validation | §5: module-local `CarouselUrlRule` (relative `/…` or absolute http/https; `javascript:`, `data:`, `//…` rejected), max 500; `target` null unless `url` present; `rel="noopener noreferrer"` recorded for the future renderer. |
| C4 media lifecycle | §5: `image_url` derived server-side from the media row; new id must exist in-tenant (422); locks only when the reference changes, old id locked only if it still exists; reorder never locks; missing image never blocks edits. |
| C5 position semantics | §5: ≥1, create appends under the parent lock, update keeps current on null, `position ASC, id ASC`, dialog renumbers 1..N, `unsignedInteger`, cap documented as none. |
| C6 parent ownership | §5: all slide ops scope tenant + `carousel_id` + id; `carousel_id` is not a request key; tests §10.7. |
| C7 migration ordering | §6: four sequenced filenames before Core's trigger migration + dated idempotent trigger migration; rollback and both engines in §10.12. |
| C8 tenant integrity verification | Composite FKs on both child tables, cross-tenant insert test, recount-from-inventory for docs (§7), public isolation tests (§10.8). |
| C9 seeder | §9: `firstOrCreate` everywhere, slides only when the carousel is empty, never deletes/overwrites; divergence from Menu documented. |
| C10 public contracts | §3: list = summaries, show = full; 404 rules; language fallback; slide inclusion rules; no admin data. |
| C11 caching | §3: deferred and documented; future key `tenant+slug+locale`. |
| C12 image semantics | §3: storage-key contract spelled out; `image_media_id` absent from public output by design. |
| C13 admin sources verified | §1: explicit verified-source list (backend + admin); browser click-through added to verification (§11.6). |
| C14 missing-media recovery | §8: drawer renders from the stored key only; remove/replace always available. |
| C15 permission granularity | §8: per-action `hasPermission` gates; backend authoritative; §10.11 tests wildcard vs plain user. |
| C16 sort dialog failures | §8: single atomic request, pending-disabled save, invalidate-and-rebuild on error, never a filtered subset. |
| C17 event semantics | §6: after-commit dispatch, scalar payloads, reorder reuses `CarouselSlideUpdatedEvent` per moved slide. |
| C18 translation integrity | §6 duplicate-language 422; §10.10 edit-keeps-other-language, cascade, public fallback; tabs driven by `useLanguages()`. |
| M1–M10 | M1 `(tenant_id, slug)` unique ✓; M2 url 500 ✓; M3 §5 ✓; M4 §3 list contract ✓; M5 documented ✓; M6 §3 ✓; M7 §6 ✓; M8 in-repo assets only ✓; M9 recount + regenerate ✓; M10 §8/§10.11 ✓. |
| Extras | `carousel_id` immutable by construction (§5); delete dialog cascade help text (§5/§8). |

---

## 14. As-built notes (2026-12-07 implementation)

Everything in §§2–10 was implemented as specified, with these deviations discovered on the way:

1. **One create migration, not four (§6/C7).** Four files stamped `2026_11_27_000000`…`000003`
   do NOT all sort before Core's `2026_11_27_000001_create_tenant_id_immutability_triggers`:
   the numeric suffix dominates, so `000002`/`000003` run *after* it and the inventory check
   throws (`carousel_slide_translations is missing`). Repo precedent (media coordination
   tables, builder tables) is a single `…_000000_create_*_tables.php`; the module now uses
   `2026_11_27_000000_create_carousel_tables.php` with the four creates in dependency order,
   plus the unchanged `2026_12_05_000001` trigger follow-up.
2. **Slide translation FK is explicit.** Eloquent derives a hasMany FK from the model name
   (`CarouselSlide` → `carousel_slide_id`), but the column is `slide_id` —
   `CarouselSlide::translations()` and `CarouselSlideTranslation::slide()` pass
   `CarouselSlideTranslationSchema::SLIDE_ID` explicitly.
3. **`ListCarouselSlideAction` verifies the parent** (`Carousel::findOrFail`) so an unknown
   carousel 404s instead of serving an empty page — the C6 test demanded it; Menu's link list
   behaves the other way and was deliberately not copied.
4. **`CarouselUrlRule` messages** reuse `__('validation.url')` (the core rules' idiom) instead
   of a module-local message key.
5. **Seeder `Lang::get` guard** uses `is_array()` (phpstan: `Lang::get` never returns null).
6. **Admin drawer target handling**: when the url field is emptied, `toPayload` sends
   `target: null` so the request cannot trip the target-without-url 422.
7. **phpstan-baseline.neon** gained one `trait.unused` entry for the module HelperTrait —
   the same baselined pattern every other module's HelperTrait carries. That file is also
   being touched by the parallel home-page session; the entries are in disjoint regions.
8. **modules.md count** corrected to "Twenty-four modules" (the doc said nineteen; Builder,
   Transfer, Webhooks, Tenant, Carousel were all unlisted).
9. **Parallel-session coordination**: the other task (`feat/e1-home-page`) had already added
   `builder_*` rows to `TenantTableInventory`, `builder.admin.*` to `AccessGateway` and
   Builder docs sections; the Carousel edits slot in beside them without overlap. The two
   shared files it modified (`shared/common.json` locales, `phpstan-baseline.neon`) needed no
   conflicting edits from Carousel (one baseline entry in a different region).
