# Template Builder — Phase A4 handoff (§7.4 transfer — the final step)

You are implementing **Step A4**, the last phase of the approved Template Builder plan.
D11 is **approved by the owner (2026-12-06, as recommended)** — recorded in §13 — so the
§7.4 contract is binding exactly as written. After your round, this session reviews the
phase senior-level; on approval, the builder is releasable (§11: A4 was the release
blocker). The plan (`docs/plans/template-builder.md`, rev 11, with the D11 recording)
wins on every disagreement.

## State you inherit

- Branch `feat/template-builder` (tip `cfbbe8db` or later, pushed as backup). Phases
  0/A/B/C/D are complete and review-approved. The builder works end-to-end; the only
  missing piece is transfer.
- **Backend tests return with A4.** §12's "no backend tests" decision was scoped to
  B, C and D; A4 is backend work whose gate is the transfer tests. Rules: `composer
  analyse` before Pest (repo convention), the full Pest suite on SQLite as gate with
  the PostgreSQL leg for the transfer and fork tests, and the two known pre-existing
  PostgreSQL failures (`StoreIdentitySettingsTest`, the PostSeeder ordering flake)
  stay excluded and untouched.
- Standing rules: backup pushes as you go (never check GitHub, never push other
  branches, never PRs); start from the current tip, rebase your own unpushed commits
  onto a moved tip, **never force-push**; `docs/port/` untouched; the six confirmed
  manifests untouched; D8 and D10 stay owner decisions; heavy commands one at a time.

## Read first

- **§7.4 in full** — the binding contract you are implementing: what the envelope gains,
  the signature trust model (self-trust only, key derived from `APP_KEY` + the
  installation uuid, nothing stored), identity binding, legacy compatibility, the
  three-case rule for a layout on import, media nulled with a warning, binding rows
  failing, and the "Not decided by D11" table (content-hash matching and cross-trust
  stay out — do not build them).
- **§11**: the A4 row, the transfer-item table (every item and its step), the A4-era
  facts to confirm, and the G1 removal rule.
- **§12**: tests T1–T19, K1–K9, U1–U8, and the transfer-side halves of J and V.
- **§13**: the D11 approval as recorded; **§5.2**: the import transaction sequences;
  **§1.15–§1.18, §1.53**: installation identity and the guard registry.

## The rules of the road for A4 (what approval means)

- Approving D11 approved **this section as a whole** — including the one optional key
  it adds to the shared export format of all thirteen standard Transfer exports. The
  other modules' importers do not change; the raw-id behaviour of other modules stays
  as it is (§13 "Not decided by D11").
- **Self-trust only.** `K = HMAC-SHA-256(key = APP_KEY, message =
  "baxela.module-export/signing-key/v1" + the installation uuid)`. Nothing stored; the
  verification key is always the *importing* installation's own; a foreign file can
  never produce an accepted signature.
- **Raw ids from another installation are never resolved by their number.** Media ids
  need a recorded mapping or are emptied with a warning (no media importer exists —
  do not build one; content-hash matching stays deferred, §14). Binding ids resolve
  through `StoreScopedIdImport` — same installation and same store only, otherwise the
  row fails the import loudly.
- **The three-case rule (F78)** for the `layout` member, told apart with
  `array_key_exists`: a JSON string replaces or creates; `null` deletes; an absent key
  leaves the destination untouched. The dry run reports the same three outcomes.

## Task 1 — first commit: G1 out, signature machinery in

The §11 rule: **the first commit of A4 removes the gate test G1 and replaces it with
the transfer tests.** Concretely:

1. Delete `Modules/Builder/tests/Feature/GateD11Test.php` (G1's ten assertions are
   §11's record; from this commit on, the T/K tests are the transfer gate).
2. Add `TransferFormat::KEY_SIGNATURE`, `TransferEnvelopeSignature`
   (sign + verify per §7.4), `InstallationIdentity::find()` (read-only — it must not
   create; `current()` already exists), and `ImportOptions::$provenanceVerified`.
3. Wire the signature into `ModuleTransferRunner::envelope()` and verification into
   `run()` and `preview()`.
4. **Confirm the two A4 facts of §11 before the dependent code**: a file carrying a
   `signature` key is accepted by the existing readers (§1.50's unknown-key rule), and
   record whether the Catalog import records `catalog.categories`/`catalog.brands` in
   the mapping ledger (§7.4 needs the answer for K-series media/binding resolution).
5. Add the compatibility tests U1–U8 (older files, older readers, future keys) and the
   first K-series signature tests (K1–K7).

Gate for this commit: `composer analyse`, Pest on SQLite, PostgreSQL leg.

## Task 2 — layouts in the store transfer (T series)

- `layout` in Content's `pages` export and import, travelling **as JSON text** (F70),
  with the three-case rule on import and in the dry run; `ContentTransfer` gains the
  layout plumbing; import sequences follow §5.2.
- `StoreScopedIdImport`: media ids from another installation emptied with a warning;
  binding rows from another installation fail the import; same-installation files
  resolve normally.
- Tests T1–T19 (two local stores, cross-installation files, the null/absent cases,
  JSON identity of the transferred layout — T11–T13 — and the dry run).

## Task 3 — the Builder section, data endpoints, docs

- `BuilderTransfer` (templates + pages sections per §7.4) and its registration in the
  Builder module config; Builder's `admin/data/*` endpoints and permissions; Builder in
  the recommended whole-install order; **the update of `docs/transfer.md`**; the
  remaining K tests (K5–K9) and the dry-run coverage.

## The gate (§11, A4 row), run locally

1. `composer analyse`, then the full Pest suite on SQLite (the two known pre-existing
   PostgreSQL failures excluded), then `pint`; the PostgreSQL leg for T, K and the
   fork/identity tests.
2. T1–T19 and K1–K9 green; U1–U8 green; G1 gone.
3. An end-to-end proof on the dev stack: export a store whose page has a saved layout,
   import it into a second local store — the layout, media and bindings resolve; then
   the same file with `source_installation` of another installation — media emptied
   with warnings, binding rows fail, nothing silently bound.
4. `docs/transfer.md` updated; the whole-install order includes Builder.
5. Write the round note
   (`docs/plans/template-builder-phase-a4-review-note.md`) with the evidence and
   commands, push as backup, and stop for review. On approval, the plan is complete
   and the builder is releasable.
