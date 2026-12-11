# Handoff 2: Live On-Canvas Editing (Phase 2) — ✅ COMPLETED

**Status: Phase 2 implemented, reviewed, and committed on `feat/live-editing` (through
`fb4e00fe`).** Retained as the historical spec. Next engagement:
`docs/plans/storefront-wysiwyg-handoff.md` (Phase 3).

## Current state — read this first

- Branch: **`feat/site-pages`** — continue ON this branch. All phases of the site-pages
  system accumulate here and are merged to `main` ONCE, after every phase is done. Do not
  create a new branch, do not merge, do not rebase.
- **All Phase 1 work is already committed** (through `12c69cb2`) and the working tree is
  **clean**. There is nothing to clean up, nothing to commit at the start, nothing to
  search for. Begin implementing immediately.
- Phase 1 (site-pages catalog, `/site` editor, admin Design / Open-in-Page-Editor buttons,
  storefront zones + labels) is done and reviewed — build on it, do not rework it.

## Your task: Phase 2 — live editing on the canvas

Make the builder's `EditorShell` canvas (used by `/site`, page/page-type/theme/template
editors) support direct manipulation, additively — the existing form-panel editing stays:

1. **Click a block → select it** (selection box + toolbar: drag handle, parent, up/down,
   duplicate, delete; syncs with the existing outline/panel selection).
2. **Double-click text → edit in place** (contenteditable; commits one prop update on
   blur/Escape; one undo unit per session).
3. **Drag to reorder + drag from palette to insert** (ghost + insertion indicator at the
   midpoint of rendered blocks; exactly one document action per drop).

### Sub-phases (report + reviewer sign-off after each, then commit)

**2A — Contracts + render instrumentation.** Add optional `liveEdit` (`prop → CSS selector`)
to block contracts where unambiguous (hero heading, rich-text body, section headings,
announcement text, footer tagline/copyright, newsletter heading — NOT binding-driven blocks
like hero-carousel/product grids). Extend both codegens (block-kit `generate.mjs` + PHP
`SyncManifestsCommand`) with parity tests. `BlockRenderer` emits `data-block-id` on every
block and `data-block-prop` on liveEdit-matched elements **only when `ctx.isEditing`** —
storefront output must stay byte-identical (regression test required).

**2B — Overlay + selection.** New `apps/builder/src/editor/live/` module: one
`pointer-events: none` overlay above the canvas iframe (inside the builder document,
outside the canvas React tree), positioned from `getBoundingClientRect()` via a single
`updateOverlay()` on scroll/resize/selection. Hover outline + type label; click selects;
toolbar per above. Listeners attach to the iframe document (same-origin). Escape clears.
Never mutate canvas DOM for chrome.

**2C — Inline text editing.** Double-click a `data-block-prop` element → contenteditable +
minimal floating toolbar. While editing: hover/select/drag handlers early-return inside the
editing element, link navigation suppressed, Enter = line break. Commit on blur/Escape →
ONE `setProp` through the same update path the form panel uses; plain props commit text
only (markup stripped), rich-text props commit sanitized HTML.

**2D — Drag reorder + palette drop.** Ghost follows cursor; drop index from block-root
midpoints; one move/insert action per drop; aborted drags change nothing. Labels documents
(single-block invariant) reject drops client-side with a message; backend validator stays
the backstop.

**2E — Verification.** Scoped tests per iteration; full backend suite once at the end;
builder + storefront + admin builds; storefront routes still `ƒ (Dynamic)` and output
unchanged. Browser E2E in `/site`: select → panel opens; edit hero heading in place →
persists after save/reload; drag hero below carousel → storefront order changes; palette
insert between blocks; Escape-cancel; labels drop rejection. Screenshots in the report.

## Rules (owner's standing orders)

- **`apps/api` is OFF-LIMITS** — unfinished port, no edits of any kind; stop and report if
  a task seems to need it.
- **Commit after each signed-off sub-phase** (conventional commits, grouped by app scope),
  then continue. **Never push, never merge** — the owner merges to main when all phases
  are done.
- One heavy command at a time, `nice -n 10`; admin builds run from `apps/admin` (not in the
  pnpm workspace); backend suite direct: `php -d memory_limit=1G vendor/bin/pest`. No `gh`,
  no CI checks. Never modify coded Default theme components.
- When Phase 2 is fully signed off, the reviewer issues the Phase 3 handoff
  (real-storefront WYSIWYG) — do not start it on your own.
