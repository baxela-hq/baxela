# E1-a handoff — home page designation (backend)

You are implementing **E1-a**, the backend half of "edit the home page in the builder".
The review cadence stands: this session reviews your round before E1-b starts. The
plan (`docs/plans/template-builder.md`) and the repo conventions win on disagreements.
This slice is deliberately small: designation, resolution, fallback, tests. Nothing else.

## State

- Branch `feat/template-builder` (tip `0b55b78a` or later — `main` was merged to
  `e3a2573d`, so rebase onto the current tip if it moved), pushed as backup; never
  check GitHub; never force-push; start from the current tip.
- All plan phases (0, A1–A4, B, C, D) are complete and reviewed. A4's transfer
  machinery exists; **E1 must not extend the transfer surface** (see Out of scope).
- Phase C built the storefront renderer; E1-b (not you) wires the home route to it.

## What you build

### 1. The designation

- A nullable boolean `is_home` on `content_pages` (dated migration, both engines —
  the Phase A1 precedent), with a **partial unique index per tenant** so exactly one
  page per store can be home: `CREATE UNIQUE INDEX … ON content_pages (tenant_id)
  WHERE is_home`. Verify it on PostgreSQL and SQLite.
- Setting a page as home clears the previous home automatically (the unique index
  enforces it; the action handles it in one transaction, §5.2's ordering — page row
  first).
- Designation is independent of `status`: an unpublished page can be the home (the
  public endpoint then falls back — see below), and un-publishing the home page also
  falls back.

### 2. Set / clear

- Through the existing admin page-update path: `is_home` accepted as a boolean field
  on the page update request (`PageRequest` + action), permission unchanged
  (`content.admin.pages.update`).
- The response carries the flag so the admin panel can badge it (E1-b uses this).

### 3. Public home resolution

- `GET /api/v1/content/public/home` (public route, same middleware shape as the
  existing public page route): resolves the store's designated home page, its
  **published** translation for the request locale, and returns the **same resource
  shape as the public page resource** — including `layout` and `media` (built in
  A2) — plus the page `title` and `slug`.
- Fallback semantics (the storefront relies on them): when no page is designated, the
  designated page is unpublished, or the requested locale has no published
  translation → **404 with a stable error code** (e.g. `home_not_set`). The storefront
  treats that as "render the coded homepage".

### 4. Tests (backend tests return with E1 — §12's carve-out was for B/C/D)

- Pest, both engines: set/clear (exactly-one-home enforcement), the unique index on
  PostgreSQL and SQLite, public resolution happy path, per-language published
  translation, every fallback case, tenant isolation (another store's home never
  leaks), and designation surviving a normal page edit.
- `composer analyse` before Pest, `pint` after; PostgreSQL leg for the migration and
  index; the two known pre-existing PostgreSQL failures stay excluded and untouched.
- A transfer note, not code: **do not add `is_home` to the export/import rows** — the
  home designation stays out of transfer in E1 (importing a foreign `is_home` would
  collide with the destination's own home; the conflict policy is a later decision).
  Record that exclusion in `apps/backend/docs/transfer.md` with one sentence.

## Out of scope (E1-b or later)

- The storefront `/` route rendering (E1-b wires it to your endpoint with the coded
  homepage as fallback).
- The admin "Set as homepage" action and badge; the builder page-list badge (E1-b).
- Home-page-specific blocks, product/category/blog page types (E3 candidates).
- Anything in `docs/port/`, the confirmed manifests, the plan document (report needed
  changes instead of editing), and `main`.

## The gate, run locally

1. `composer analyse`, full Pest on SQLite (the two known pre-existing PostgreSQL
   failures excluded), `pint`; PostgreSQL leg for the migration/index and new tests.
2. The endpoint demonstrated against the dev stack: designate, resolve, un-designate,
   fallback 404 shape.
3. Round note with evidence and commands (`docs/plans/template-builder-e1a-review-note.md`),
  push as backup, stop for review.
