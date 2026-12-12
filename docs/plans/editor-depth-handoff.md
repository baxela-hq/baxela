# Handoff 4: Editor Depth (Phase 4 — FINAL)

## Current state — read this first

- Branch: **`feat/live-editing`** — continue ON this branch (stack: `feat/site-pages` →
  `feat/live-editing`; everything merges to `main` once, after this phase). Do not create
  branches, merge, or push.
- **Phases 1–3 are done, reviewed, and committed** (through `f8f1a105`); the working tree
  is **clean**. Nothing to clean up or commit at the start — begin implementing immediately.
- This is the LAST phase. After its final sign-off the reviewer wraps up and the owner
  merges — do not start anything beyond this note.

## Your task: Phase 4 — editor depth on top of everything

Five features, each shippable and sign-off-gated. The standing guardrail tightens for this
phase: **every new prop or document feature must be inert when unused** — a store that never
touches Phase 4 features renders byte-identical documents, and the full backend suite +
storefront build must prove it (regression tests, like the Phase 2/3 ones).

### Sub-phases (report + reviewer sign-off after each, then commit)

**4A — Section container block (one nesting level).**
A first-party `section` block whose props include a child block list (contracts → both
codegens → parity, as always). Constraints, deliberately tight: sections live at the document
root; they contain LEAF blocks only (no section-in-section); root may mix sections and leaf
blocks. Required everywhere, recursively consistent: contract schema, `DocumentValidator`
(nested validation incl. the labels/chrome rules staying root-level), `LayoutGateway`
save/find (verify `builder_blocks` storage handles the nesting or extend the encoding —
check `Modules/Builder/app/Gateways/LayoutGateway.php` first and design with it), transfer
export/import (`BuilderTransfer` must round-trip nested documents — add a test), block-kit
`parseDocument`/`BlockRenderer` recursion, storefront pipeline (inert for flat documents),
and the editors: canvas renders children, drag gains an "inside" decision (VvvebJs midpoint
plus container-edge rule), Puck mapping via the adapter (a section's children become a Puck
zone if that is cheaper than custom handling — document the choice). The Phase 2/3 overlay,
inline edit, and live-page bridge must keep working over nested layouts (geometry from the
child wrappers is unchanged in principle).

**4B — Responsive breakpoint overrides.**
Add breakpoint state to the editor (base / mobile / tablet, reusing the existing viewport
buttons — preview by constraining canvas width, never transform scale). Scope the overridable
prop set narrowly and explicitly: `hidden` (visibility) plus the layout-ish props the target
blocks already render as inline styles or classes (padding/margin, grid columns on
grids/carousels). Storage: per-block `props._breakpoints.<bp>.<prop>` overrides (schema in
the contract; validator enforces the whitelist). Form fields write to the active breakpoint
when one is selected. Rendering: block-kit resolves base+override for the CANVAS, and for the
storefront emits scoped CSS (`@media (max-width: …)` per block id via a `<style>` element in
the pipeline output) — server-rendered, no client JS, no layout shift; overrides absent ⇒ no
style element, byte-identical output. Document the chosen pixel thresholds in one place.

**4C — Global style kit.**
The storefront already runs on semantic CSS variables (bg-primary, text-foreground, …) from
the theme work. Make their VALUES admin-editable per store: a language-independent
`style_kit` setting (Setting module, typed schema like other settings, admin PATCH through
the existing settings endpoint + the admin Settings UI — a "Design" group with color and
font-family fields), rendered by the storefront shell as a single `<style>` override when
non-default. Defaults unchanged ⇒ no override element. The builder canvas and live-page mode
read the same kit so WYSIWYG holds. No block contract changes.

**4D — Reusable sections (snippet model).**
Leverage the existing templates system (`LayoutOwnerKind::Template`, language-null): "Save
selection as template" from the editor (selected blocks → template via the existing create
endpoint — extend it to accept an explicit block list if it only takes page refs), and a
Templates panel in the editor (insert = copy-on-insert through the existing insert path).
Live-linked reusable instances (edits propagating to every page) are explicitly OUT of scope —
copy-on-insert only, and the UI must say "inserts a copy".

**4E — Revision history browser.**
Snapshot documents on publish: new `builder_document_revisions` table (migration; tenant,
document, revision, blocks payload, author, created_at; keep the last 20 per document,
pruning older in the same transaction as the save). Admin endpoints (list + restore; restore
= validated save-as-new-revision through the normal path, never a raw overwrite). Editor UI:
a History panel (list with author/time, preview = read-only canvas of the snapshot, restore
button). Apply to all page_type/theme_layout/page owners through the gateway so every editor
surface gets it uniformly.

**4F — Verification.**
- Scoped suites per sub-phase; **full backend suite once** at the end; builder + storefront +
  admin builds; storefront routes still `ƒ (Dynamic)`.
- The byte-identity regressions: a flat pre-Phase-4 document renders identically (storefront
  test), no `_breakpoints`/style-kit output when unused, no revision rows for stores that
  never published during the phase.
- Transfer round-trip test for nested documents; validator rejections (section-in-section,
  unknown breakpoint prop, labels/chrome rules under nesting).
- Browser E2E: build a nested section on the home region; inline-edit and drag inside the
  section (canvas AND live-page mode); hide a block on mobile breakpoint → real storefront at
  narrow width hides it, desktop unaffected; style kit color change reflects on storefront +
  canvas; save-selection → insert copy elsewhere; publish twice → history lists two
  revisions → restore the first → canvas/storefront revert. Clean up ALL dev-store documents
  you create.

## Rules (owner's standing orders — unchanged)

- **`apps/api` is OFF-LIMITS.** No edits of any kind; stop and report if a task seems to
  need it.
- **Commit after each signed-off sub-phase** (conventional commits, grouped by app scope).
  **Never push, never merge.**
- One heavy command at a time, `nice -n 10`; admin builds from `apps/admin`; backend suite
  direct (`php -d memory_limit=1G vendor/bin/pest`); no `gh`, no CI checks. Never modify the
  coded Default theme components.
- 4A is the risky one (storage + transfer + validator recursion): if `builder_blocks` cannot
  carry nesting without a schema change, STOP after documenting the finding and propose the
  migration in your report before writing it — the reviewer decides.
- When Phase 4 is fully signed off, your engagement ends: the reviewer wraps up and the
  owner merges `feat/live-editing` to `main`.
