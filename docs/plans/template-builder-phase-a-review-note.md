# Template Builder — Phase A (A1–A3) review handoff

**Purpose:** Everything a reviewing agent needs to review the completed Phase A backend
work (Steps A1–A3 of `docs/plans/template-builder.md`, rev 11) without re-deriving it.
This note supplements the plan; where they disagree, the plan wins.

**State (current, after round 2):** committed on **`feat/template-builder`**
(nine Phase A commits through `ec54051f`, then the `.npmrc` fix and Step B
migration commits; `main` untouched at `86c84c1a`; nothing pushed). Gates: `composer
analyse` clean, pint clean, full container SQLite suite **1920 passed / 52 skipped /
0 failed**, PostgreSQL legs green except the two known pre-existing
`StoreIdentitySettingsTest` failures (and the pre-existing PostSeederTest
tenant-sequence flake documented in the round 2 addendum). Gate test G1 green.
Step A4 (§7.4 transfer) remains **blocked on owner decision D11** — nothing of it
was built. The round 1 record below (including its gate table) is kept as the
first-round history; the round 2 addendum at the end is current.

---

## 1. What was built, per step

### A1 — Backend foundations (`composer analyse` gate applies per step)

- **Canonical contracts** at repo root `contracts/`: nine block manifests
  (`contracts/blocks/*.json`), four binding manifests (`contracts/bindings/*.json`),
  `contracts/rich-text.json`, and fixtures under `contracts/fixtures/`
  (binding queries P/C/B/S, documents V1–V29 incl. test-only
  `manifests/identity-probe.json`, rich-text R1–R24, golden responses, currency M1–M18).
- **Nullable page content**: migration
  `Modules/Content/database/migrations/2026_12_05_000002_make_page_translation_content_nullable.php`
  (`->change()`), `PageRequest` content → `nullable|string`, and the single permitted
  `ContentTransfer` rule change (null content exports/imports; no `layout` key).
  `ext-dom` added to `apps/backend/composer.json` (+ lock hash updated).
- **New Builder module** `apps/backend/Modules/Builder/` (registered in
  `modules_statuses.json`): three store-owned tables with `props` as JSON text and
  **no cast** (`builder_documents`, `builder_blocks`, `builder_templates`), partial
  unique indexes, owner/language consistency (PG `CHECK`, SQLite triggers), composite
  FK with `tenant_id`, tenant-immutability trigger migration
  `2026_12_05_000001_…`, `TenantTableInventory` + tenancy plan §4.4 updated,
  `TenantTableInventoryTest` extended.
- **Core layout contracts** (`Modules/Core/app/Contracts/Gateways/Layout/`):
  `LayoutGatewayInterface`, `LayoutOwner`, `LayoutTarget`, `LayoutDocument`,
  `LayoutBlock`, `LayoutOwnerKind`; exceptions + `LayoutRequestDecoder` in
  `Modules/Core/app/Support/Layout/` (envelope decoded once with objects kept,
  `layout` member alone handed to `LayoutDocument::fromJson()`).
- **Validator** (`Modules/Builder/app/Layout/`): `DocumentValidator` (§3.5 complete:
  document/block/props rules, 12 field kinds, limits 300 blocks / 1 MiB / 64 KiB /
  50 slots / 12 sources / 100 media), `BindingQueryValidator` (§3.4 query + output
  contracts), `RichTextValidator` (DOMDocument, reject-never-clean, §3.7 allow-list).
  Driven by generated PHP projections (`block-manifests.php`, `binding-manifests.php`,
  `rich-text.php`) produced by `php artisan builder:sync-manifests` (run mode declared);
  a test proves projections equal the canonical JSON.
- **Layout gateway** (`Modules/Builder/app/Gateways/LayoutGateway.php`): transaction-
  required writes, revision conflict 409 with current revision in meta, validation
  inside save, new/changed-binding existence checks (unchanged bindings never
  re-checked), corrupt stored rows → `builder.layout.corrupted` (500, reported).
- **Existence probes** (validator-serving, not transfer code): existing
  `categoryExists`, new `brandExists` (Catalog), new
  `postCategorySlugExists` (`Core…Content\ContentGatewayInterface` + Content impl).
- **Gate test G1** (`Modules/Builder/tests/Feature/GateD11Test.php`): all ten §11
  assertions (no `layout` export key, import writes no builder rows, no signature
  machinery, no Builder transfer class/config/routes/files, envelope has no `signature`).

**Spike facts confirmed before dependent code (§11):** DOMDocument parses every
rich-text corpus case; a `props` tree with `{}`, `[]`, nested empties round-trips
byte-identical on PostgreSQL and SQLite (J1–J9, J13–J15); nullable migration verified
fresh + down/up upgrade path on both engines; PG concurrency spike (standalone script):
generation-backed/staging/legacy media run under the existing lock helper (staging/
legacy lock-free — hence A2 row locks), missing → `ModelNotFoundException`, retired →
`media_generation_retired`, forked saves serialize on the owner row (one rev 1, one 409).

### A2 — Content integration

- **Media lock kinds**: `MediaGatewayInterface::mediaLockKinds()` and
  `MediaReferenceLockInterface::withReferenceRowLock()` implemented in Media
  (generation read allowlisted in `core.tenancy` query-site config);
  `MediaReferenceLocks::forReferenceChange()` in Core (generation rows ascending,
  then media rows ascending, one call per operation; introduced inactive →
  422 `builder.layout.media_missing`).
- **Gateways**: `ContentGateway::lockPageLayout()` (+ `LockedPageLayout` DTO),
  `Builder\TemplateGatewayInterface::lockDocument()` + Builder impl. (Template gateway
  built in A2, not A3 as the inventory table says, because apply-template is A2.)
- **Page endpoints** (Content, through `LayoutRequestDecoder`, step-6 members validated
  before decoding): `GET/PUT admin/pages/{id}/layouts/{language}`,
  `POST …/apply-template` (additionally requires `builder.admin.templates.show`),
  `PATCH admin/pages/{id}/status`. Public page resource now adds `layout` + `media`.
- **Lock-order rework**: `UpdatePageAction` locks the page row first, then runs the
  featured-image change and removed-language layout deletions through
  `forReferenceChange` in one lock set; `DeletePageAction` deletes all layouts under
  the same order (§5.2). Featured-image-missing pages are now saveable (intended, §3.6).
- Tests: L1–L10, L15–L20 (spy-gateway matrix), X1/X5/X6/X10 sequential, X2/X3/X7/X11/X12/X13
  forked on PostgreSQL, J10/J11/J16–J21 (J18 page half over HTTP with probe manifests).

### A3 — Editor endpoints

- **Binding gateways** (`CatalogBindingGateway`, `ContentBindingGateway`): call the
  public list actions with the locale as `Accept-Language`, return plain arrays in
  §3.4 wire types (money normalized to 2dp strings on both engines via `Money`). No
  transaction of their own.
- **Budget + resolver** (`Modules/Builder/app/Bindings/`): budget lives on the request
  object (`BindingBudgets`; `sweep()` in controller `finally`; 10 s hard lifetime);
  two `SET LOCAL` (25 ms guard, then computed limit) per provider statement with
  re-entrancy flag; per-source transactions; 57014 → `provider_timeout`.
- **Endpoints**: `GET admin/blocks`, `GET admin/context`,
  `POST admin/bindings/resolve` (64 KiB body, 1–12 sources, active-locale check,
  dedupe, `throttle:60,1`), template CRUD + `POST admin/templates/from-page`
  (extra `content.admin.pages.layout.show` check). `builder.admin.*` added to
  `TENANT_OWNER_WILDCARDS`.
- **Test-only fault provider**: `test.fault` (memory/exit/slow) active only when
  `config('builder.test_faults')` (`BUILDER_TEST_FAULTS`) is set; `X-Test-Worker`
  header middleware registered only then. H1–H6 test exists and **skips** without the
  CI php-fpm override env — it was not executed here.

---

## 2. Gate results (round 1 record, as run)

| Check | Result |
|---|---|
| `composer analyse` (Larastan 6) | ✅ clean (baseline regenerated — new entries are the standard Pest-trait `method.notFound` pattern other modules carry) |
| `pint` on touched paths | ✅ passed |
| Full suite, container SQLite | ✅ **1918 passed, 24 skipped, 0 failed** |
| PostgreSQL (scoped: Builder, Content, Media, Catalog-public, Tenant registry) | ✅ all pass incl. forked X tests and budget facts E1/E4/E5 |
| PostgreSQL (full suite) | ⚠️ 1935 passed / 10 failed on first run — see §4 |
| G1 (D11 gate) | ✅ green through A1–A3 |

Host-side `composer test` shows unrelated environment failures (host PHP lacks
`ext-bcmath`/`pdo_pgsql`, Google-auth needs network/redis); the container run above is
the authoritative SQLite result. Commands used: scoped `sh scripts/test.sh <paths>`
(host, SQLite `:memory:`) and `docker compose exec app … pest …` with
`DB_CONNECTION=pgsql DB_DATABASE=baxela_test REDIS_HOST=redis` for PG legs (one heavy
command at a time, `nice -n 10`).

## 3. Review focus / decisions needing your eye

1. **Nine block manifests are partly invented.** The plan specifies only `hero`
   completely (plus example props for `product-grid`/`newsletter`) and names the rest
   in §9.4. Fields for rich-text, category-showcase, brand-row, featured-posts,
   promo-banner, faq are the implementer's inference from names + §3.4 providers.
   Confirm or amend before Step C builds components against them.
2. **Cross-module utility import:** Content actions/resource import Builder's pure
   `LayoutMediaReferences` to extract media refs from not-yet-saved documents (the
   gateway contract intentionally has no such method). Flag if you prefer it in Core.
3. **Golden response fixtures** (`contracts/fixtures/responses/`) are hand-authored
   from §3.4 examples, not generated from real public endpoints as §12 prescribes.
   Resolver output is shape-tested against the manifests (`BindingsTest`, O1–O11),
   but a golden-diff test would be stronger.
4. **Budget test coverage is partial:** implemented E1, E3–E9 (incl. E7), W8/W9, E5-PG.
   Not implemented: E2, E10–E21 (controlled-clock/fork timing doubles), N1–N6 series,
   W1–W7 kernel/child-process series. H1–H6 built, not run (CI-designed).
5. X4 is covered via X13; X8 via X3 (generation) + X7 (staging row path); X9 legacy
   shares the staging path (legacy fixtures in L18); X14 opposite-call spy assertions
   live in L18–L20.

## 4. PostgreSQL full-leg failures — disposition

First full PG run: 1935 passed / 10 failed. Eight failures were **fork-test pollution
(ours, fixed)**: forked tests commit the RefreshDatabase transaction, and cleanups
initially ran inside the reopened transaction so teardown rollback resurrected
committed language/page/user rows (unique violations in CoreSeeder/PostSeeder,
count mismatches in Page/Sitemap, locale static pollution in FailedJob).
Fix: `finishForkCleanup()` in Content's test `HelperTrait` (deletes committed
languages + acting user, **commits** deletions, reopens tx) wired into all six fork
tests; same treatment for the E5 budget test's commit. Verified: single-process PG
rerun of Content + CoreSeeder + FailedJob + Setting = **98 passed, only the 2 Setting
failures below remain**.

Remaining 2: `StoreIdentitySettingsTest` (seeds / preserves) fail on PG **in
isolation on a fresh DB**. No Setting code is touched by this diff; assessed
**pre-existing PG-leg failure**. A clean-tree verification was attempted but blocked
by network (image entrypoint `composer install` needs downloads) — treat as assessed,
not proven, and worth a separate look.

## 5. How to verify quickly

```bash
cd apps/backend
nice -n 10 composer analyse
nice -n 10 sh scripts/test.sh Modules/Builder/tests Modules/Content/tests/Feature/PageLayoutTest.php Modules/Content/tests/Feature/MediaLocksTest.php
# PostgreSQL legs (dev stack up, fresh test DB):
docker compose exec -T postgres psql -U baxela -d postgres -c "DROP DATABASE IF EXISTS baxela_test;" -c "CREATE DATABASE baxela_test;"
docker compose exec -T -e DB_CONNECTION=pgsql -e DB_HOST=postgres -e DB_PORT=5432 -e DB_DATABASE=baxela_test -e DB_USERNAME=baxela -e DB_PASSWORD=password -e REDIS_HOST=redis app \
  sh -c 'nice -n 10 php -d memory_limit=512M vendor/bin/pest Modules/Builder/tests Modules/Content/tests'
```

Note: inside the app container, `contracts/` must also exist at `/var/contracts`
(container mount is `apps/backend` only; on a normal checkout/CI the repo-root
`contracts/` resolves via `base_path('../../contracts')`).

## 6. Boundaries respected

- No §7.4 code (see G1 list above); A4 still blocked on D11.
- A1 outside Builder module touched only: nullable migration + `ContentTransfer`
  nullable rule, `PageRequest`, `PageTranslation` docblock, `ext-dom`, tenant
  inventory (+3 tables), `builder:sync-manifests` command-mode declaration,
  three existence probes. A2 additionally: page actions/endpoints, public resource,
  media gateway methods. A3 additionally: Builder endpoints, binding gateways,
  `builder.admin.*` wildcard.
- No commits made; branch/merge decisions are the owner's.

---

## Round 2 addendum (completion per `template-builder-phase-a-round-2-handoff.md`)

Work is committed on **`feat/template-builder`** (4 commits: docs, A1–A3 bundle,
E/N/W tests, contracts/goldens/Core move + generator fix). Nothing pushed;
`main` untouched since branching.

### Task 1 — missing §12 series (now complete)
- **E2, E10–E21** implemented verbatim from §12 in
  `Modules/Builder/tests/Feature/BindingBudgetExtendedTest.php` with the prescribed
  doubles: `DelayedPgsqlConnection` (`DB::extend` + `DB::purge`, overriding
  `statement()`/`beginTransaction()`) and `WaitingPgsqlPdo` (`setPdo()`, from E17).
  All pass on PostgreSQL 18 with the 300 ms margins (E1/E4/E5 unchanged and green).
  Notes for the reviewer: events are recorded **after** execution so the callback's
  SET LOCALs precede the guarded statement (E4/E18 reading); statements the callback
  itself stopped are not recorded, PostgreSQL-cancelled (57014) ones are.
- **N1–N6** (`BindingConnectionIsolationTest`) and **W1–W7**
  (`WorkerLifecycleTest` + `Modules/Builder/tests/Support/WorkerLifecycle` harness:
  kernel-driven requests, one connection object) implemented and green on PG.
  W4/W5 fork real children (memory fatal → non-zero exit; `exit()` → 0) and assert
  the child session vanishes from `pg_stat_activity` with no other
  idle-in-transaction session. W3 uses the resolver's `provider_error` fault mode.
- Test-only probes were added to `BindingBudgets`
  (`$beforeStatementProbeForTests`, `$installProbeForTests`) behind the same
  test-only discipline as the existing clock probe — worth a look.
- E, N, W series are now complete; H1–H6 remain built-and-skipping locally (CI-only).

### Task 2 — `contracts/` in the container
Chosen mechanism: read-only compose mount `./contracts:/var/contracts:ro` on the dev
`app` service, so the existing `base_path('../../contracts')` resolution works
unchanged on host and in container. The manual `/var/contracts` copy is gone (the
container was recreated; sync-manifests verified against the mount). Documented in
`Modules/Builder/README.md`. Production images do not need the mount (PHP projections
are committed; contracts are a build/test-time source only).

### Task 3 — golden fixtures from live endpoints
New command `builder:generate-binding-fixtures [--output-dir=]` (mode:
`tenant-fan-out`): seeds canonical rows in one transaction, renders each provider
through the real binding gateways with a frozen clock, writes
`contracts/fixtures/responses/*.json`, rolls back. **Run it once against a freshly
migrated database** — PG sequences advance across rollbacks, so repeat runs drift ids.
Semantic diffs vs the hand-authored files (endpoint wins): fresh-DB sequence ids
(1, not 501/88/15/7); product `rating_avg: null`, `rating_count: 0` (no reviews are
seeded); product `image_url` is the full deterministic object key; post `image_url:
null` (the column, not the media) with variants populated; post content
`<p>Guide body</p>`; 4-space pretty-print. O1–O11 and BindingsTest pass against the
generated files on both engines. One course-correction during the task: the generator
initially used raw `DB::table` updates for timestamps, which the query-site
architecture test rightly rejected — it now uses model writes.

### Task 4 — `LayoutMediaReferences` to Core
Moved to `Modules/Core/app/Contracts/Gateways/Layout/`; all Content/Builder callers
repointed; Builder no longer imports from Content. The class still defaults to
loading Builder's committed `block-manifests.php` projection by path (no class
dependency) — flag if you would rather inject manifests at every call site.

### New gate numbers (round 2)
`composer analyse` clean (baseline regenerated for the new test-support files);
pint clean on touched paths; Builder+Content+Tenant-registry PostgreSQL legs green
(262 passed in the combined Builder+Content run after fixing the two findings below);
full container SQLite suite: **1920 passed / 52 skipped / 0 failed** (the 26
additional PG-only E/N/W tests skip on SQLite, on top of the 26 round-1 skips).
G1 still green.

### Findings during round 2 (for the reviewer)
1. **PostSeederTest PostgreSQL flake is pre-existing, mechanism identified:** any
   earlier test in the process that creates a Tenant row inside its transaction
   (e.g. `withDefaultStoreMembership`, used by Audit tests) advances the tenant
   sequence; `PostSeeder` then writes under tenant 2+ while the test counts under
   tenant 1 → 0 posts. Reproduced with `AuditLogTest` alone (no Builder tests):
   identical failure. Same family as the two known Setting PG failures; left alone.
2. The §12 test double cannot live in a namespace that resolves `DB::` unqualified —
   trait closures in test namespaces need FQCN facades (round-2 tests do this).
3. Frozen manifests untouched (rich-text, category-showcase, brand-row,
   featured-posts, promo-banner, faq still await owner confirmation).
