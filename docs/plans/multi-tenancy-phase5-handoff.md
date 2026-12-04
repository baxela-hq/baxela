# Multi-Tenancy Phase 5 — Handoff to the implementing agent

You are implementing **Phase 5** of `docs/plans/multi-tenancy.md` (§8 Phase 5) on branch
`feat/multi-tenancy`. Phases 1–4 are done, verified and pushed (HEAD at the time of this
brief: `734dffc0`). Phase 5 covers **search, order documents, transfer/export, and the
console command run-mode declaration table** (§6.8, §6.9, §6.10, §6.7.2).

Before writing code, read: this document; the plan's §6.8, §6.9, §6.10, §6.7.2 and §8
Phase 5; the Implementation Record at the end of the plan file (Phases 1–4, especially
the 41 Phase 4 deviations); and §10 rows 53–60, 66, 80, 107 — your acceptance rows.

## Ground rules (non-negotiable)

- The plan text is authoritative. Deviations are allowed but MUST be logged in the
  Implementation Record (end of `docs/plans/multi-tenancy.md`), same format as Phases
  1–4's.
- Edit original migrations in place (A1). Conventional commits, scope
  `backend/{module}` or `backend`. Commit after every verified batch and push to
  `origin/feat/multi-tenancy`.
- Verification per batch: `composer analyse` exit 0, Pint clean on touched files, SQLite
  full suite (parallel ok), PostgreSQL full suite **serial only** (`DB_CONNECTION=pgsql
  DB_HOST=postgres DB_PORT=5432 DB_DATABASE=baxela_backend DB_USERNAME=baxela
  DB_PASSWORD=password`, `php -d memory_limit=1G vendor/bin/pest`). **Never run the PG
  plane under pest `--parallel`** — the processes share one database and produce spurious
  failures. Work through Docker Compose (`docker compose exec -T app sh -c '...'`); no
  host PHP. Prefix heavy commands with `nice -n 10`. Do NOT check GitHub Actions.
- Architecture facts you must not re-litigate (all landed and verified in Phases 1–4):
  - `TenantContext` modes; MODE_CENTRAL only via `CentralOperations` (registry,
    authorized callers, mandatory reason). `runForTenant` restores in `finally`.
  - **The spatie permission team IS the tenant context** (`TenantTeamResolver` reads
    `TenantContext::tenantId()`). Never call `setPermissionsTeamId`. Pivot writes run
    inside `runForTenant($tenantId)`.
  - Platform-role reads go through `PlatformRoleAssignment` (team-immune), never the
    team-filtered `roles()` relation — except `AccessGateway::tenantAdminUserIds()`,
    which enters the tenant first and qualifies the guard predicate (Phase 4 deviation
    33).
  - Bulk/query-builder writes stamp `tenant_id` only from `TenantWriteStamp::
    tenantIdForWrite()`; raw chains get `TenantQueryScope::apply()`. The allowlists live
    in `Modules/Core/config/config.php` (`core.tenancy.query_sites`, `validation_rules`)
    and are enforced per-site by architecture tests — **adding or removing a `DB::table`
    chain or a bare `unique:`/`exists:` rule on a store-owned table requires updating
    the allowlist** (Phase 4's reviewer hit this twice; check it before every run).
  - Store runtime is per request (`TenantResolved` listener, `AppliesStoreRuntime`) and
    per job (capture/apply/restore around the context snapshots); per-process application
    in `SettingServiceProvider::boot()` is gone. Platform settings go only through
    `PlatformSettingsInterface` (allowlisted names; `PlatformSettingMissing` on
    missing/malformed; `platform:setting.{name}` cache + `platform:setting.generation`
    bump). `ResolvesFxSettings` and friends rethrow tenancy exceptions via
    `TenancyExceptions::isTenancy()` and keep the documented fallback for infrastructure
    failures only.
  - `command_modes` (Core config) currently declares only `tenancy:audit` and
    `webhooks:retry-delivery`, and the architecture test
    (`TenantCommandModeArchitectureTest`) asserts the exact symmetry "registered ⟺ the
    command file contains CentralOperations". **Phase 5 replaces that heuristic with the
    full §6.7.2 table** — see batch 4 below; this is the planned deliverable, and the
    test's first assertion (`->toBe(['tenancy:audit' => 'central', ...])`) will need the
    new shape.
  - `tests/TestCase.php` defaults every test to tenant 1 and flushes the spatie cache;
    PostgreSQL sequences survive rollbacks — never hard-code store-owned row ids
    (Phase 4 deviation 4). Tests needing a real default-store membership call
    `$this->withDefaultStoreMembership($user)`.
  - Mockery partial mocks of classes that gained constructor args need the args passed
    (`Mockery::mock(X::class, [$arg])->makePartial()`).
  - The phpstan baseline is at 485 entries; keep it there unless a new error is genuinely
    unavoidable (regenerate + document).
  - The media trash disk is private (`trash://`); it is NOT a `MediaDiskEnum` case — do
    not add one.
  - Media lifecycle (§6.4): generation row is the serialization point; reuse eligibility
    reads `media_object_generations`; deletion goes through the lease/intent state
    machine. Anything you touch in Media must keep `MediaReferenceLock` /
    `MediaObjectLease` semantics intact.

## Already in place that Phase 5 builds on (do not redo)

- `order_document_sequences` is already `UNIQUE(tenant_id, type, year)` (Phase 2 review
  fix); `transfer_remaps` already has the leading-`tenant_id` source unique; `transfer_imports`
  already carries `tenant_id` (Phase 2 bulk pass). Schema is NOT your work — wiring is.
- `DiscountTransfer`'s blanket coupon update is already wrapped in
  `TenantQueryScope::apply()` (Phase 2 bulk pass); verify it satisfies §6.10's intent and
  close K5's record entry accordingly.
- Store runtime per request/job exists (Phase 4) — document prefixes, seller identity and
  the document year read from it.
- `SettingTransfer` already skips platform names (Phase 4 deviation 18); verify the
  credential exclusion (`fx_api_key` ciphertext, payment credentials) still holds for
  row 59.
- The queue payload stamp + `JobProcessing`/`JobAttempted` lifecycle (Phase 1), the
  broadcast registry section (K7), and the media two-stage sweep (Phase 4,
  `discovery+fan-out` declared early per deviation 28) are done.

## Your work, in order

### Batch 1 — §6.8 Search (do this first; it is self-contained and testable)

Read §6.8 in full — it carries rev 4.3/4.4/4.6/4.7 refinements that are load-bearing.

- Documents gain `tenant_id` (stamped from the product row at journal-append time — a
  document can never carry a tenant its row did not have); `tenant_id` joins
  `filterableAttributes`; the primary key stays `product_id` (one database sequence);
  the journal/cursor/lease/heartbeat tables stay installation-level.
- **One choke point, fail closed**: every search goes through `SearchClientInterface`;
  implementations build `tenant_id = {id}` from `TenantContext::tenantId()`
  unconditionally and throw in MODE_INACTIVE and MODE_CENTRAL (the `TenantScope` rule).
  Eloquent hydration stays a second line, not the boundary (rows 55/56).
- Writers resolve the product's tenant via a narrow central lookup by primary key (the
  §6.2 bootstrap pattern) and build the snapshot under `runForTenant`; a tenant-lookup
  failure throws before any index write.
- Gate/generation/cutover stay installation-wide (a reindex is a platform event).
- Commands: register `catalog:reindex` (ReindexCatalogSearchCommand — the class exists,
  it is NOT registered) and schedule it nightly; register `catalog:search:install`,
  `catalog:search:cleanup` (classes exist, unregistered) and Media's
  `media:regenerate-variants` (K2). Modes per the §6.7.2 table (batch 4).
- Reconciler: treat a missing or mismatched `tenant_id` as a repairable stale document,
  repaired through the same re-snapshot path (row 80 — stale queued writes cannot
  overwrite or resurrect; the existing tombstone/retired-ID registry fail closed).
- Tests: rows 55, 56, 57, 80, 92 (92 is the immutability interplay — mostly covered by
  existing trigger tests; assert the search-side reading).

### Batch 2 — §6.9 Order documents

- `DocumentNumberService`: lock per `(tenant, type, year)` — the unique is already
  composite, so the first-allocation race path needs the tenant in its re-query.
- Per-store document prefix setting with the platform default fallback (in place of the
  single `config('order.documents.prefixes.{type}')`).
- Seller identity + year from the store runtime at generation time (in a job that is the
  job's tenant; `StoreTimezone::year()` becomes the store's year automatically).
- PDFs move to `tenants/{tenant_id}/documents/{number}.pdf` on the `local` disk;
  downloads resolve through scoped models (row 54 — store B cannot fetch store A's file
  even given the file name).
- Sweeps `order:cancel-expired`, `order:sweep-generating-documents`,
  `order:reconcile-refund-credit-notes` become tenant fan-out — each store's timezone
  decides what "expired" means (declare their modes in batch 4).
- `ResolveOrderCodeAction` per §6.9's four-step contract (rev 4.3 F6 + rev 4.5 F5):
  central read `order.lookup` resolving code → `(id, tenant_id)` ONLY; authorize
  (super-admin | the order's customer | store staff with active membership in the
  order's tenant + order-view permission + resolved tenant == active tenant); then
  `runForTenant` and return only the audience's fields. Anything else → 404 (rows 53/107).
- Tests: rows 53, 54, 107.

### Batch 3 — §6.10 Transfer and export

- Lock name → `transfer:import:{tenant_id}:{module}` (today `TransferImportSession::
  LOCK_PREFIX` is `transfer:import:` + module only) so two stores can import the same
  module concurrently (row 60).
- Cross-store import is a remap import: the raw-id shortcut (same installation → reuse
  ids) is valid ONLY when source tenant == destination tenant; otherwise refused (row
  58). Lease/fencing/savepoint rules of the import session are unchanged.
- Settings export split (row 59): a store admin's export contains store rows only — no
  platform settings, no credentials (`fx_api_key` ciphertext, payment credentials).
  Phase 4's `SettingTransfer` already skips platform names; verify credentials too and
  close the gap if any remains. A platform-level export, if kept, is a super-admin
  `CentralOperations` operation.
- Verify `DiscountTransfer`'s coupon/promotion/redemption writes satisfy §6.10 under the
  Phase 2 scoping and close K5 in the defects list (§9.8) if the record still lists it
  open.
- Tests: rows 58, 59, 60.

### Batch 4 — §6.7.2 command-mode declaration table + architecture test (the Phase 5 signature deliverable)

- Declare a mode for EVERY command that touches a store-owned table, per the §6.7.2
  table: `platform` (the five listed), `central` (`catalog:search:reconcile`,
  `catalog:reindex`, `catalog:search:install`, `catalog:search:cleanup`,
  `media:outbox:process` bootstrap-only, `tenancy:audit`), `tenant-fan-out`
  (`order:cancel-expired`, `order:sweep-generating-documents`,
  `order:reconcile-refund-credit-notes`, `webhooks:prune`,
  `media:regenerate-variants`), `bootstrap` (`webhooks:dispatch-deliveries`),
  `discovery+fan-out` (`media:outbox:sweep` — already declared early per Phase 4
  deviation 28).
- **Rewrite the architecture test**: the current heuristic (registered ⟺ the command
  file contains `CentralOperations`) cannot express tenant-fan-out. The Phase 5 shape:
  every command touching a store-owned table MUST declare a mode in
  `core.tenancy.command_modes`; an undeclared one fails the test (row 66); a declared
  mode must match what the command actually does (central commands contain the
  `CentralOperations` + `->run(` discipline; fan-out commands iterate the stores and run
  the body under `runForTenant` — check that structurally, e.g. fan-out must reference
  the tenant gateway/context and must not write store-owned tables outside the loop).
- Mind Phase 4's deviations 25/28: `media:outbox:sweep` is already declared; system
  alerts write through the default tenant (documented).
- Tests: row 66.

### Batch 5 — Queue-worker runtime isolation proof

§8 Phase 5 acceptance: "two stores served in sequence by one process see only their own
values" for the queue-worker path. Phase 4 delivered per-job capture/apply/restore; add
the explicit two-store-in-one-worker test (real `queue:work --once` on the database
driver, or the sync-driver equivalent the Phase 4 tests use), asserting the second job
sees only its own store's runtime values. Rows: the §8 Phase 5 acceptance line.

## Acceptance (§8 Phase 5 — all must pass)

Rows 53–60, 66, 80, 107. Specifically: a reindex over two seeded stores leaves no
document without `tenant_id`; two stores served in sequence by one process see only
their own values; suite green on both planes.

## Verification commands (inside `apps/backend`, via Docker Compose)

```sh
docker compose exec -T app nice -n 10 composer analyse
docker compose exec -T app vendor/bin/pint --test <touched-files>
docker compose exec -T app nice -n 10 sh -c 'php -d memory_limit=1G vendor/bin/pest --parallel'
docker compose exec -T -e DB_CONNECTION=pgsql -e DB_HOST=postgres -e DB_PORT=5432 \
  -e DB_DATABASE=baxela_backend -e DB_USERNAME=baxela -e DB_PASSWORD=password \
  app nice -n 10 sh -c 'php -d memory_limit=1G vendor/bin/pest'   # SERIAL ONLY
```

## Final steps

- Update the Implementation Record (end of `docs/plans/multi-tenancy.md`): replace the
  Phase 5 plan text's status, record what landed per batch and EVERY deviation with its
  reason, and the final verification numbers for both planes.
- Commit per verified batch (`feat(backend/{module}): ...`), push after each batch and at
  the end. The local `commit-msg` hook enforces the convention.
- Phase 5 does NOT touch `docs/module-dependency-graph.html` (no module is added,
  renamed or removed) — regenerate it only if you add a module, per the root AGENTS.md.
