# Template Builder — Phase A4 implementation record

Branch `feat/template-builder`, from tip `0b55b78a` (never force-pushed;
backup pushes only). Plan of record: `docs/plans/template-builder.md`
rev 11 with the D11 approval recorded in §13. This is the last build
step; on approval the builder is releasable (§11).

## Task 1 — G1 out, signature machinery in (`07f9345b`)

- `GateD11Test.php` deleted (the §11 rule: first A4 commit removes G1;
  T/K/U are the transfer gate from here on).
- `TransferFormat::KEY_SIGNATURE`; `TransferEnvelopeSignature`
  (`Modules\Core\Support\Transfer`): `K = HMAC-SHA-256(APP_KEY,
  "baxela.module-export/signing-key/v1" + uuid)`, signature =
  HMAC-SHA-256(K, `"baxela.module-export/v1" + canonical JSON`),
  canonical form = decoded-with-objects-distinct, keys sorted, lists
  in order, fixed encode flags; `hash_equals` comparison. Nothing
  stored; verification always uses the importing installation's own
  uuid via the new read-only `InstallationIdentity::find()`.
- `ImportOptions::$provenanceVerified` (default false; appended last
  for BC).
- Runner: `envelope()` signs every standard export; `run()` verifies
  at step 3 of §7.4's order (after structure check, before the import
  lock), records `provenance` in the return + persisted summary and
  the `provenance_unverified` warning; `preview()` reports it. The
  same-installation narrowing now reads `find()` instead of
  `current()`, so an import never creates the identity row (K7).
- The two §11 A4 facts, confirmed before dependent code: (1) a file
  carrying `signature` is accepted by existing readers
  (`TransferFile::decode` checks format/module/version/sections by
  name — proven by U2); (2) the Catalog import **does** record
  `catalog.categories` / `catalog.brands` remaps
  (`ImportCatalogDataAction::register()` per entity), so the mapping
  tier for binding ids is real.
- U1–U8 + K1–K5, K7, K8 tests. Also declared `builder:media-origins`
  in `core.tenancy.command_modes` (platform) — a Phase D omission the
  architecture test caught.

## Task 2 — layouts in the store transfer (`5e078ce6`)

- `ContentTransfer::exportPages` writes `layout` (JSON text via
  `LayoutGateway::find()->toJson()`, or explicit `null`) on **every**
  translation row.
- Import applies the three-case rule (F78) per §5.2's sequence inside
  the row transaction with the page row locked: decode
  (`layout_invalid:layout_json` for non-JSON or non-string) →
  `StoreScopedIdImport::resolveLayoutTree` (binding failures fail the
  row before any write) → media locks (`forReferenceChange` over
  existing ∪ new refs; introduced-but-vanished media pruned with
  `unknown_media:{id}`) → page write → layout save/delete. Validator
  failures map to `layout_invalid:…` (`unknown_schema` →
  `unsupported_schema`) and roll the page write back with them.
  `skip` touches nothing in any case; dry runs resolve read-only and
  report `layout_saved` / `layout_deleted` / `layout_untouched`.
- `StoreScopedIdImport` (Core): raw numbers admitted only when
  `provenanceVerified && identified && source === current`
  uuid — checked in that order so a row-less installation never
  creates its identity. Any other file runs the standard resolver
  with both raw switches off (namespace preserved: recorded mappings
  still resolve; `allow_raw_ids` never reaches a layout). Media
  unresolved → nulled with `ref_unresolvable_legacy:media.media:{id}`
  / `unknown_media:{id}`; binding category/brand ids and
  post-category slugs fail the row as
  `layout_invalid:binding_ref:{provider}:{id|slug}`.
- T1–T19 + K6/K9 + mapping-tier, deleted-medium, binding-failure and
  unknown type/schema cases (27 tests).

## Task 3 — Builder section, endpoints, docs (`5300cec4`)

- `BuilderTransfer` (`templates` section): rows are the template
  create shape; import matches by normalized name, honours
  update/skip, replays through the template actions inside the row
  transaction, applies the same three-case layout rule and
  store-scoped thumbnail resolution, and records the remap
  (`builder`, `templates`). Registered in Builder's module config.
- `admin/data/*` endpoints (export / import preview / import /
  imports list) mirroring Content's module-bound controllers;
  permissions derive from route names as
  `builder.admin.data.*`. The preview resource now carries
  `provenance`.
- `docs/transfer.md`: signature contract, layout member rules,
  Builder rollout row, and Builder in the recommended whole-install
  order after Content.
- Template transfer tests (9): cross-store round trip (media +
  thumbnail nulled, remap recorded), own-store keep, update-by-name,
  skip, null/absent cases, dry run, binding failure, HTTP endpoints.

## Gate evidence

| Check | Result |
|---|---|
| `composer analyse` | Clean (baseline regenerated for the new tests' Pest-crate entries; diff scoped to the new files) |
| Full Pest suite (SQLite) | **1971 passed, 52 skipped, 0 failed** (8020 assertions). One failure on the first run was the Phase D `command_modes` omission above — fixed and verified targeted; suite green after. |
| PostgreSQL leg | Transfer tests green: `TransferLayoutsTest` (27), `TransferTemplatesTest` (9), `TransferSignatureTest`, `TransferTenancyTest`, `TransferInstallationIdentityTest`, `FullInstallRoundTripTest`, `ContentDataTransferTest` (40 in the combined scoped run). |
| `pint --test` on all touched paths | Pass (21 files) |
| G1 | Gone (deleted in Task 1 commit); T/K/U are the gate |

### End-to-end proof on the dev stack

Against the running dev stack (API on :8085), scripted over HTTP:

1. Attached a tenant-1 medium (id 42) to page 7's hero ("A4 E2E
   Sale"), exported Content from tenant 1 — envelope carries a
   64-hex `signature`, `source_tenant: default`.
2. Imported into tenant 2 (a second local store, membership added for
   the gate): run summary `provenance: verified`; tenant 2's page
   layout keeps the heading with the image nulled
   (`ref_unresolvable_legacy:media.media:42` in warnings) — nothing
   bound by number across stores.
3. Same file with `source_installation` rewritten to a foreign uuid,
   imported back into tenant 1: `provenance: unverified` +
   `provenance_unverified` warning, media again nulled, layout
   otherwise preserved. Nothing silently bound.

## Deviations and flags for review

1. **Media nulling shape.** §7.4 says unresolved media is "nulled …
   Every other property of the field, such as `alt`, is kept." The
   only validator-legal reading implemented here: the whole image
   field becomes `null` (a present image requires an integer
   `media_id ≥ 1`), while the block's other props are untouched.
   Template thumbnails null the scalar. Flagging the interpretation.
2. **`rawNumberAdmitted` uses `InstallationIdentity::current()` per
   §7.4's table, ordered after the provenance check.** Short-circuit
   order is load-bearing (a row-less installation never reaches
   `current()`, preserving K7). The runner's own narrowing uses
   `find()` for the same reason.
3. **Layout resolution walks the decoded tree generically**
   (image-shaped objects `{media_id, alt}`, binding-shaped
   `{provider, query}`) instead of manifest-driven field walking —
   no Core→Builder manifest reach needed; the validator remains the
   authority on shape at save time.
4. **Dry-run validation.** Dry runs perform full id resolution
   (binding failures fail the row) but cannot run the document
   validator without writing (no Core-side validation entry point);
   unknown block/schema failures surface only on real runs. T18's
   three outcomes are reported identically either way.
5. **Template absent/null on update** replays the current document
   through the update action only when name/status/thumbnail
   actually changed (otherwise the revision would bump for a
   no-op); null-on-create creates with an empty document then
   deletes it in the same transaction, so reads/exports report
   `layout: null` consistently.
6. **Dev-data touched for proofs** (local DB only): a `fa` language
   seed from Phase D remained; a membership for the gate tenant was
   added; page 7's layout and a foreign-variant page carry gate
   headings. The Q18 probe media row from Phase D was deleted after
   it broke the media list resource (s3 disk unconfigured in dev —
   now removed).
7. **Network degradation during the gate** (environmental): npm /
   Docker Hub were intermittently unreachable; all builds and suite
   runs completed from warm caches after retries.

## Stop point

A4 gate met locally: analyse clean, full suite green, PG transfer
leg green, T1–T19/K1–K9/U1–U8 covered, G1 gone, end-to-end proof
recorded above. Stopping for senior review. On approval the plan is
complete and the builder is releasable.
