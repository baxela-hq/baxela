# Handoff 2: Live On-Canvas Editing — THIS ENGAGEMENT: PHASE 2 ONLY

You are the **implementing agent**. A senior agent (the reviewer) reviews your work after every
sub-phase, may fix code directly between sub-phases, and issues the next handoff when this one
is complete. This note is your entire task. Phase 1 (site pages structure) is DONE and committed
on branch `feat/site-pages` (commits `62db7de3..cb987f03`) — read those files first; you build
on them. Do not re-implement or "improve" Phase 1 surfaces.

## Standing rules (from the owner — non-negotiable)

- **`apps/api` is OFF-LIMITS.** The NestJS port is unfinished; no edits of any kind. If a task
  seems to require it, stop and report.
- **Commit every change when a sub-phase is signed off** — conventional commits, grouped by
  app scope, nothing left in the working tree. **Never push** (owner's order only).
- One heavy command at a time, `nice -n 10`, never parallel suites/builds/installs. Scoped
  tests during iteration; full suite once at the end. Admin builds run from `apps/admin`
  (it is NOT in the pnpm workspace; `pnpm --filter` silently matches nothing).
- Backend suite runs direct: `php -d memory_limit=1G vendor/bin/pest` (artisan test swallows
  the memory flag). Never use `gh`, never check CI. Never modify the coded Default theme
  components. No storefront behavior changes in this phase (see 2A: render instrumentation
  must be inert outside the editor).

## Branching

Cut `feat/live-editing` from `feat/site-pages` (Phase 1 is not yet merged; this phase stacks
on it — the owner will sequence the merges).

## The task

Make the builder editor (the `EditorShell` used by `/site`, `/pages/[id]/edit`,
`/page-types/[type]/edit`, `/themes/...`, `/templates/[id]/edit`) support **direct manipulation
on the rendered canvas**: click a block to select it, double-click text to edit it in place,
drag blocks to reorder, drag from the palette to insert — Vvveb-style. The form-panel editing
stays fully functional; live editing is additive.

### Sub-phase 2A — Contracts: `liveEdit` bindings + render instrumentation

1. Extend the block contract schema (`contracts/blocks/*.json`) with an optional `liveEdit`
   map: prop name → CSS selector inside the block's rendered output, e.g. for `hero`:
   `"liveEdit": {"heading": "h1", "ctaLabel": "a[data-cta]"}`. Add it ONLY where the mapping
   is unambiguous (start with: hero heading, rich-text body, announcement-bar text,
   newsletter heading, section headings of category-showcase/brand-row/featured-posts/
   promo-banner/product-grid, footer tagline + copyright, header logo alt not needed).
2. Codegen: extend `packages/block-kit/scripts/generate.mjs` so the generated TS manifest
   types carry `liveEdit?: Record<string, string>` (mirror how existing fields flow); extend
   the PHP projection (`SyncManifestsCommand`) and re-sync. Keep the contracts→TS→PHP parity
   tests green (add coverage: a liveEdit entry's selector must be a string; parity between
   generated TS and PHP for a block with liveEdit).
3. Render instrumentation in `packages/block-kit/src/render.tsx` (`BlockRenderer`): when
   `ctx.isEditing` is true, the wrapper around each block emits `data-block-id="<id>"`, and
   for each `liveEdit` entry the matching element inside the block's rendered output gets
   `data-block-prop="<propName>"`. Implementation choice: instrument via React `cloneElement`
   wrapping, or a post-render DOM pass in the canvas (see 2B) — pick ONE and document why in
   the code comment. **Requirement: when `isEditing` is false (the storefront, public
   rendering), output must be byte-identical to today.** Add a regression test asserting
   render output contains no `data-block-` attributes when `isEditing` is false.
4. Blocks whose props don't map to a single element (bindings-driven blocks like
   hero-carousel, product grids fed by bindings) get NO liveEdit entries this phase — they
   remain form-panel edited. Selection and drag still work for them (block-level
   `data-block-id` covers all blocks).

### Sub-phase 2B — Overlay layer: hover, selection, element toolbar

5. New `apps/builder/src/editor/live/` module: an overlay rendered by `EditorShell` INSIDE
   the builder document but OUTSIDE the canvas iframe's React tree (VvvebJs lesson 1).
   Architecture:
   - A single `<LiveOverlay>` component, absolutely positioned over the canvas iframe,
     `pointer-events: none`; its children (toolbar buttons) re-enable pointer events.
   - A controller that attaches `mousemove`/`click` listeners to the canvas iframe's
     `document` (the canvas is same-origin — find how the current Puck canvas exposes its
     iframe; explore `editor-shell.tsx` and the puck adapter before designing).
   - Hover: outline + a small type/name label (block type from the document, not the DOM).
   - Click on a `data-block-id` element: select it — selection box with a compact toolbar:
     drag handle, select-parent, move-up, move-down, duplicate, delete. Selection must ALSO
     sync with the existing outline/panel selection (selecting on canvas opens the block's
     form panel, and selecting in the outline moves the selection box — one source of truth
     for "selected block id").
   - One `updateOverlay()` routine driven by scroll/resize/selection events; recompute from
     `getBoundingClientRect()` of the canvas node plus iframe offset. Never mutate canvas
     DOM for chrome.
6. Keyboard: Escape clears selection (and cancels any active inline edit — see 2C). Arrow
   keys / Tab are left alone. All toolbar controls real buttons with aria-labels.

### Sub-phase 2C — Inline text editing

7. Double-click on a `data-block-prop` element inside the selected block: make that element
   `contenteditable`, focus it, show a minimal floating toolbar (bold/italic/link if cheaply
   feasible via the existing rich-text conventions — otherwise plain text only this phase;
   document the choice). Rules (VvvebJs lesson 6):
   - While editing: hover/selection/drag handlers early-return for events inside the editing
     element; link navigation suppressed (`preventDefault` on anchor clicks); Enter inserts
     a line break, does NOT commit.
   - Commit on blur or Escape with a changed value → dispatch ONE prop update
     (`setProp(blockId, prop, value)`) through the same document-update path the form panel
     uses; Escape with unchanged value = pure cancel. One undo unit per editing session.
   - Rich-text props (rich-text body) accept the sanitized HTML; plain props (headings,
     labels) commit text only — strip markup.

### Sub-phase 2D — Drag reorder + palette insertion

8. Drag the selection toolbar's handle (or the block itself): a lightweight ghost follows the
   cursor; an insertion indicator shows the drop position computed from the MIDPOINT
   (horizontal center line for vertical stacks) of the rendered block roots — cursor past the
   midpoint = after, before it = before (VvvebJs lesson 4). On mouseup: ONE document action
   (move block), then the canvas re-renders and the selection follows the moved block.
   Aborted drags (mouseup outside) change nothing.
9. Palette insertion: dragging a palette entry uses the same indicator; drop inserts the new
   block at the computed index through the same insert path the palette's click-to-add uses
   today. If the current Puck palette cannot be dragged from, add drag handles to its items —
   do not rebuild the palette.
10. Per-type drag rules from the contracts' category: chrome blocks (announcement-bar/header/
    footer) and labels documents keep their existing constraints (a labels document always has
    exactly one block — drop on it must be rejected by the CLIENT with a clear message, and
    the backend validator remains the backstop).

### Sub-phase 2E — Verification

- Scoped: block-kit tests (new instrumentation + parity), blocks tests, Builder pest if any
  backend surface changed (2A's manifests). Full backend suite ONCE at the end.
- Builds: admin (untouched expected), builder, storefront — storefront build MUST still show
  every `[locale]` route as `ƒ (Dynamic)` and binary-identical storefront output (2A rule).
- Browser E2E on the dev stack: in `/site` → home region: click the hero heading → form panel
  opens; double-click it → type → blur → prop updated and canvas reflects it; save → reload →
  persisted. Drag the hero below the carousel → order swaps → save → storefront shows the new
  order. Drag a palette block between two blocks → inserts. Escape-cancel path. Labels
  document rejects drops client-side. Puck form-panel editing still works alongside.
- Evidence in the report: screenshots of hover/select/edit/drag states + the E2E transcript.

## Deliverables & report

Per sub-phase (2A…2E): (1) files changed grouped by commit-scope, (2) scoped test results,
(3) deviations with reasons, (4) for 2E the full gate results + browser evidence. Wait for
reviewer sign-off after each sub-phase, then commit everything for that sub-phase before
continuing. When Phase 2 is fully signed off, the reviewer issues the next handoff (Phase 3:
real-storefront WYSIWYG — do not start it).
