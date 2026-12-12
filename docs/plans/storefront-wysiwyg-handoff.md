# Handoff 3: Real-Storefront WYSIWYG (Phase 3) — ✅ COMPLETED

**Status: Phase 3 implemented, reviewed, and committed on `feat/live-editing` (through
`f8f1a105`).** Retained as the historical spec. Next engagement:
`docs/plans/editor-depth-handoff.md` (Phase 4 — final).

## Current state — read this first

- Branch: **`feat/live-editing`** — continue ON this branch (it stacks on `feat/site-pages`;
  everything merges to `main` once, after all phases). Do not create branches, merge, or push.
- **Phases 1 and 2 are done, reviewed, and committed** (through `fb4e00fe`); the working tree
  is **clean**. Nothing to clean up or commit at the start — begin implementing immediately.
- Do not rework Phase 1/2 surfaces. You are adding a real-page editing mode on top of them.

## Your task: Phase 3 — the canvas becomes the real storefront

Today the builder edits documents in a Puck canvas that *approximates* the page. Phase 3 makes
the editing surface the **actual storefront page** — real chrome, real binding data, real
styling — with the Phase 2 interactions (select, inline edit, drag) working on it, and an
"edit this page" entry on the storefront itself.

### Sub-phases (report + reviewer sign-off after each, then commit)

**3A — Authenticated edit mode on the storefront.**
Backend: an edit-ticket flow modeled on the existing builder SSO ticket
(`Modules/Auth/app/Support/Sso/BuilderTicketService.php`) — the builder mints a short-lived,
single-use, tenant-bound ticket via a new `builder/admin` endpoint; a new **public** storefront
endpoint redeems it and sets a signed, short-TTL, tenant-scoped "storefront edit" cookie.
Storefront: when the edit cookie is present (read per-request — never cached), pages render
block documents with `ctx.isEditing`-style instrumentation (reuse Phase 2's `data-block-id` /
`data-block-prop` stamping) and mount a slim `EditBar` (page label, language, "Open in
builder" placeholder). Hard requirements, tested: **zero output change without the cookie**
(no attributes, no bar, byte-identical SSR — regression test like Phase 2's), edit-mode
responses are `no-store`, and the ticket is rejected for the wrong tenant, after expiry, and
on replay. Permissions: the mint endpoint sits under the builder admin guard like the SSO one.

**3B — Real-page canvas in the builder.**
`/site` gains a "Live page" toggle for the selected target: instead of the Puck canvas, the
canvas pane loads the real storefront URL for that page (theme regions → the storefront home;
CMS page → `/pages/{slug}`; semi zones → the page's route) with a freshly minted edit ticket.
Cross-origin note: builder (3001) and storefront (3000) differ — communication is
**postMessage**-based: a small script the storefront loads ONLY in edit mode forwards
hover/select/dblclick/drag geometry for `data-block-*` elements to the parent; the builder
reuses the Phase 2 overlay/bridge logic on the receiving side and dispatches document actions
through the same save pipeline (existing endpoints, builder session auth). Same-origin-style
direct DOM access is NOT available — do not fight that; the message protocol is the design.
Start conservative: the message set is exactly what Phase 2's overlay needs (element rects on
scroll/resize/mutation, click, dblclick, pointer drag points, and an "edit mode ready" ping).

**3C — In-place editing of zones and labels on coded pages.**
On semi pages (products/blog/brands) in live mode: zone block documents are selectable/
editable/droppable exactly like 3B; the **coded content is visibly locked** (a subtle overlay
badge, not a blocker); declared labels render click-to-edit and commit to the `{key}:labels`
document (one prop, one undo unit, Phase 2C rules). If a page has no zone/labels documents
yet, the first edit creates them through the normal save path (the lazy owner-row creation
already handles this).

**3D — "Edit this page" on the storefront.**
Wire the EditBar's "Open in builder" to a builder deep link that opens `/site` with the right
target + language for the current page (map storefront route → site-page key via the Phase 1
catalog; CMS pages by slug). The link needs no ticket (the builder has its own session).

**3E — Verification.**
- Scoped tests per iteration (Auth ticket tests, storefront edit-mode regression, any backend
  touched); full backend suite ONCE at the end; builder + storefront + admin builds;
  storefront routes still `ƒ (Dynamic)`.
- Browser E2E: mint → storefront shows EditBar; builder Live page on `/en` home → select the
  real hero → inline-edit heading → save → hard reload shows the change; `/en/products` live
  mode → drop a block into the top zone → save → visible; click-to-edit a label → labels doc
  updated; EditBar deep link lands on the right `/site` target; **no cookie → no edit mode,
  byte-identical page**; replayed/expired/wrong-tenant ticket rejected. Screenshots in the
  report. Clean up any dev-store documents you create.

## Rules (owner's standing orders — unchanged)

- **`apps/api` is OFF-LIMITS.** No edits of any kind; stop and report if a task seems to
  need it.
- **Commit after each signed-off sub-phase** (conventional commits, grouped by app scope).
  **Never push, never merge.**
- One heavy command at a time, `nice -n 10`; admin builds from `apps/admin`; backend suite
  direct (`php -d memory_limit=1G vendor/bin/pest`); no `gh`, no CI checks. Never modify the
  coded Default theme components — 3C makes them *lockable*, not editable.
- Security-sensitive phase: the edit cookie, ticket redemption, and cache behavior get
  reviewer scrutiny — err toward restrictive defaults and document every decision in code.
- When Phase 3 is fully signed off, the reviewer issues the Phase 4 handoff (editor depth) —
  do not start it on your own.
