# E1-a implementation record — home page designation (backend)

Branch `feat/e1-home-page`, from `main` at `27ddcc7d`. Implemented directly by the
reviewer session per the owner's workflow change ("you will implement the plans").
Everything in `docs/plans/e1a-handoff.md` is built; nothing else.

## What was built

- **Migration** `2026_12_06_000001_add_is_home_to_content_pages.php`: nullable
  `is_home` on `content_pages` plus the partial unique index
  `content_pages_tenant_is_home_unique ON (tenant_id) WHERE is_home` — exactly one
  home per store, enforced physically on both engines.
- **`PageSchema::IS_HOME`**; `Page` model fillable + boolean cast; admin `PageRequest`
  accepts `sometimes boolean`; the admin `PageResource` exposes `is_home` as a
  boolean (the E1-b badge reads this).
- **`UpdatePageAction`**: inside the existing transaction (page row locked first per
  §5.2), a submitted `is_home: true` clears the previous designation
  (`… WHERE is_home → null, WHERE key NOT this`) before setting this row — the
  unique index never sees two homes. An update **without** the key keeps the flag
  (the action reads the current value when the key is absent).
- **Public home endpoint**: `GET /api/v1/content/public/home`
  (`ShowHomeController` + `ShowHomeAction`) — resolves the designated page,
  **published** only, and returns the same `PageResource` shape as every other
  public page (layout + media + picked translation). When nothing qualifies, it
  answers **404 with `{"code": "home_not_set"}`** — the storefront's fallback signal.
  Language picking follows the public convention (visitor language, then the stored
  translation).

## Gate evidence

| Check | Result |
|---|---|
| `composer analyse` | ✅ clean (baseline regenerated: +18 entries scoped to `HomePageTest.php` — the standard Pest-trait `method.notFound` pattern; nothing absorbed) |
| `pint --test Modules/Content` | ✅ 225 files |
| `HomePageTest` on **SQLite** | ✅ 9 passed |
| `HomePageTest` on **PostgreSQL** | ✅ 9 passed (savepoint pattern for the index-violation test — the violated statement aborts a PG transaction, rolled back to the savepoint) |
| Full Pest suite (SQLite) | 33 failed / 1853 passed — classified in E1-b: 6 were this round's migration `down()` (fixed + verified on both engines), 1 is the container-only `contracts/` fixture path (J18), the other 26 are in modules E1-a never touched |
| `docs/transfer.md` | exclusion recorded: the home designation is deliberately not part of the transfer (each destination designates its own; a transferred flag would collide) |

## Test list (9)

1. Designate through the update path (`PATCH`, `assertJsonPath('data.is_home', true)`).
2. Exactly one home per store when the designation moves (previous → null).
3. The designation survives a normal edit without the key.
4. Public home serves the designated page **with its layout**.
5. `home_not_set` when nothing is designated.
6. `home_not_set` when the designated page is unpublished.
7. Accept-Language fallback to the stored translation.
8. Tenant isolation: another store's context resolves no home (action level — public
   requests resolve the store from the host, which the test request cannot express).
9. The partial unique index refuses a second home at the database level (savepoint
   pattern).

## Notes for review

- PostgreSQL nuance: a unique violation inside the RefreshDatabase transaction aborts
  it (25P02); the index test uses `DB::beginTransaction()` / `DB::rollBack()`
  (savepoint) so the outer transaction survives — the SQLite run passes unchanged.
- The migration was verified against **a fresh database and an existing one** (the
  dev stack migrated it live on PostgreSQL during the gate).
- E1-b is next: storefront `/` route + admin "Set as homepage" action + badge.
