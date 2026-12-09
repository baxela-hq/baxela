# Phase H — Contact pilot calibration report

**The real output of Phase H.** Executed the full per-module loop (MASTER §5) on
Contact (1,408 prod LOC) and recorded every place the loop needed amending,
every kernel gap the pilot filled, and the effort numbers for later modules.

**Status:** proposals only. The owner signs off on the amended loop before any
further module phase starts (H acceptance criterion); MASTER §5 bars a MINOR
bump until then. Phases J onward should inherit
`docs/port/plan/_templates/module-phase-template.md` and the amendments below.

## Effort calibration

| Signal | Contact (this pilot) |
| --- | --- |
| Laravel prod LOC | 1,408 |
| Nest module LOC (hand-written) | ≈1,050 (entities, migrations, DTOs, 9 actions, 4 controllers, mappers, errors, transfer, seeder, module) |
| Kernel fixes this pilot | ≈70 LOC across `BaseEntity`, `TenantRepository`, `provideTenantRepository`, `data-source`, eslint, `main.ts` |
| Parity specs / goldens | 19 specs (7 runnable now, 12 staged), 7 goldens |
| Agent session | one continuous session; ≈120 tool operations, ≈40 source files read |

**Projection for later phases (agent sessions, one heavy command at a time):**

- **S modules** (≤ ~2k LOC-equivalent, e.g. Tax, Menu, Inventory, Audit): ~1 session each.
- **M modules** (~2–5k, e.g. Media, Content, Shipping, Discount, Notification): ~2–3 sessions.
- **L modules** (> ~5k, e.g. Catalog I/II, Order, Auth, Builder): ~5+ sessions.
- The **first** module of a *shape* is ~1.5× later ones of the same shape (pilot tax); Contact absorbed the tenancy/DDL/validation/parity firsts.

No MASTER §9 size estimate is materially off; Contact's `S` is accurate.

## Loop amendments (proposed, with evidence)

1. **Step 3 — store-owned triggers must be created by the module migration.**
   The kernel trigger migration (`2026_12_07_999999_*`) sorts *before* module
   migrations (module dates are later), so on a fresh run it cannot know about
   tables created afterwards. *Amendment:* each module migration that creates a
   store-owned table also creates its `${table}_tenant_immutable` trigger
   (idempotent; the kernel migration covers pre-existing tables).
   *Evidence:* Contact tables had no trigger until added to the migration;
   `parity:schema` compares them and passes.

2. **Step 3 — enum CHECK canonical form.** Laravel's `enum()` renders
   `CHECK (col = ANY (ARRAY['a'::character varying, …]::character varying[]))`;
   writing `col::text = ANY (ARRAY[…]::text[])` canonicalizes to a *different*
   definition and fails the gate. *Amendment:* use the
   `col = ANY (ARRAY[…]::varchar[])` form verbatim.
   *Evidence:* two schema-gate failures → pass after the fix.

3. **Step 4 — `TenantRepository` DI wiring.** The kernel had no sanctioned way
   to provide a `TenantRepository` subclass (modules may not import
   `DataSource`/`Repository`). *Amendment:* added
   `core/db/tenant-repository.provider.ts` → `provideTenantRepository(Repo,
   Entity)`; every module uses it. *Evidence:* the module is lint-clean with no
   raw TypeORM imports.

4. **Step 4 — `BaseEntity` timestamps must be assigned in JS.** Laravel's
   `timestamps()` columns are `timestamp(0) NULL` with **no DB default**;
   `@CreateDateColumn` emits `DEFAULT` → NULL `created_at`/`updated_at`.
   *Amendment:* `BaseEntity` assigns timestamps in `@BeforeInsert` /
   `@BeforeUpdate` (Eloquent parity). *Evidence:* rows saved with NULL
   timestamps before the fix; correct after.

5. **Step 4 — `TenantRepository.save` must compare `tenant_id` numerically.**
   A read-back bigint `tenant_id` is a string (`"1"`); the ownership check
   compared it to the numeric context id → a **false** ownership violation on
   every update path. *Amendment:* numeric comparison. *Evidence:* the
   subscribe update path returned `500 core.tenant.ownership_violation`
   (attempted `"1"` vs expected `1`).

6. **Step 5 — DTO validation needs Laravel messages + `required` short-circuit.**
   class-validator default messages drift, and a missing field emits several
   messages (`string`+`required`+`max`) where Laravel emits only `required`.
   *Amendment:* every decorator carries Laravel's message string, the global
   pipe sets `stopAtFirstError: true`, and decorators are ordered so Laravel's
   winning rule is evaluated first. *Evidence:* an empty body now returns the
   byte-identical `{name,email,subject,content} required` envelope.

7. **Step 14 — parity needs a `generatedIds` normalizer.** Create routes return
   a server-generated surrogate `id` with no stable cross-environment value, and
   re-recording a POST accumulates rows in the oracle. *Amendment:* added the
   `generatedIds` rule (mask id-shaped scalars; explicit fields; logged reason),
   used on create responses on top of `timestamps`. *Evidence:* submit/subscribe
   specs pass and stay stable across repeated replays.

8. **Step 14 — create-spec determinism / oracle mutation.** POST recording
   mutates the Laravel oracle (adds a row); the harness has no per-run reset for
   install-mutating specs. *Recommendation:* keep `generatedIds` + `timestamps`
   masking for create responses (done), and add a Nest-only `seedFixtures`
   table-reset for **list/count** specs when K starts (the plan's deterministic
   fixture lifecycle). *Evidence:* repeated `check` runs stay green with masking;
   a count-sensitive list spec would need the reset.

9. **Config — `data-source.ts` migration glob.** It only matched
   `src/migrations/*`; module migrations under `src/modules/**/migrations` were
   invisible to the CLI. *Amendment:* glob both roots. *Evidence:* Contact
   migrations did not appear in `migration:show` until fixed.

10. **Lint — module seeders carve-out.** Module seeders are DI-free CLI scripts
    that legitimately use the `DataSource`; the tenancy raw-access ban targets
    request handlers. *Amendment:* eslint carve-out for
    `src/modules/**/seeders/**`. *Evidence:* the Contact seeder.

11. **Latent — partial-filter case sensitivity.** `QueryService.partial` uses
    `ILIKE` "for MySQL ci-collation parity", but the oracle runs **PostgreSQL**
    (case-sensitive `LIKE`). Admin list filters (K) may false-DIFF.
    *Recommendation:* decide against the real engine and add a parity spec.
    *Evidence:* `param-format.md` still says "Laravel runs MySQL".

12. **Latent — seeder iteration order.** `ContactDatabaseSeeder` (and its
    Laravel original) iterate active languages via an unordered query, so the
    seeded row order differs between engines → an admin list spec on the seeded
    tenant will DIFF. *Recommendation:* point such specs at a fresh tenant, or
    order deterministically on both sides. *Evidence:* Laravel vs Nest seeded
    subject order.

13. **Staging — transfer participant vs data endpoints.** A participant's
    *implementation* ports in the module phase (step 11b), but its four
    `data/*` HTTP endpoints depend on the Core transfer engine/file plane (AD).
    *Amendment:* port the participant; stage the data-route specs with
    `requiresPhase: AD`. *Evidence:* `admin-data-export` / `admin-data-imports`.

14. **Inventory drift (minor).** Contact: 13 controllers / **9** concrete
    actions (the 2026-12-05 "11 actions" counted two abstract bases), 13 routes
    — otherwise exact. Refresh `scripts/port-inventory.sh` to exclude abstracts.

## Kernel changes made by the pilot (all reviewed-visible)

- `core/entities/base.entity.ts` — JS timestamp assignment (amendment 4).
- `core/db/tenant.repository.ts` — numeric `tenant_id` comparison (amendment 5).
- `core/db/tenant-repository.provider.ts` — new DI helper (amendment 3).
- `apps/api/src/data-source.ts` — module migration glob (amendment 9).
- `apps/api/src/main.ts` — `stopAtFirstError` (amendment 6).
- `apps/api/eslint.config.mjs` — seeder carve-out (amendment 10).
- `packages/parity` — `generatedIds` rule (amendment 7).

## Result

- `pnpm parity:check` → **PASS 15 · DIFF 0 · SKIPPED 27 · ERROR 0** (Contact's
  public family green; Contact admin/auth specs + the 12 staged specs
  skip-with-report).
- `pnpm parity:schema` → **PASSED**, Contact tables matching (their allow-list
  entries removed).
- `apps/api` typecheck + lint + build green; swagger exports the 8 Contact
  request paths (the 4 transfer data paths are AD).
