# Handoff 1: Site Pages System — ✅ COMPLETED

**Status: Phase 1 implemented, reviewed, and committed on `feat/site-pages`
(commits `62db7de3..cb987f03`).** This note is retained as the historical spec.
The next engagement's handoff is `docs/plans/live-editing-handoff.md` (Phase 2).

You are the **implementing agent**. Another senior agent (the reviewer) will review your code
after each sub-phase and may correct/update it. Build exactly what this note specifies — the plan
was designed against the real codebase and approved by the owner. Do not redesign it; if
something in here conflicts with reality, stop and surface the conflict in your phase report
instead of improvising a different architecture.

**Scope of this engagement: Phase 1 (sub-phases A–E) only.** Phase 2 below is included as
context for where this is heading and to explain design choices — it is a SEPARATE future
engagement. Do not implement any part of it.

## Repo state you start from

- Branch: create `feat/site-pages` from `main` (see "Branching" below).
- The **theme composition system** is already shipped on main (through commit `7137886c` and
  later): typed theme registry (`contracts/themes.json` → TS + PHP codegen), block themes
  (`bazaar`), theme region layouts (header/footer/home), the builder `/themes` landing page,
  and admin → builder SSO new-tab deep links. Read those files first — Phase 1 copies their
  patterns extensively.
- A **NestJS port** of the Laravel backend has started (`apps/api/`, per-module freeze planned).
  `docs/port/plan/MASTER.md` is referenced by AGENTS.md but does not exist yet. Before touching
  `apps/backend/Modules/Builder`, check whether a port ledger has appeared and whether the
  Builder module is frozen; if it is, surface the conflict in your report. Do not edit `apps/api`.

## What you are building (context)

The owner wants Vvveb-style site structure and page editing (reference: demo.vvveb.com — theme
page → "Edit theme" → full-site editor with a searchable left sidebar of pages; "Design" action
on the pages list; "Open in Page Editor" button on content forms). Page taxonomy:

- **untouchable** — auth, cart, checkout, profile (listed but greyed),
- **editable** — home, CMS pages,
- **semi-editable** — products list, blog list, blog post, brands list, brand detail: admins can
  change page **labels** and add **blocks above/below** the coded content (zones).

Phase 1 delivers the structure; Phase 2 adds live on-canvas editing. Phases 3–4 (real-storefront
WYSIWYG; editor depth) are OUT OF SCOPE — do not implement them.

## Phase 1 — structure (approved plan; implement as specified)

### A. Site-page catalog contract + backend

1. **`contracts/site-pages.json`** (new): ordered catalog, one entry per page:
   ```json
   { "key": "products.list", "label": "Products", "group": "commerce", "route": "/products",
     "capability": "semi", "zones": ["top", "bottom"],
     "labels": [{"name": "heading", "label": "Page heading"}] }
   ```
   - `editable`: `home` (editor target = theme home region). CMS pages are dynamic (from the
     Content module), not contract entries.
   - `semi`: `products.list`, `blog.list`, `blog.post`, `brands.list`, `brands.detail` — zones
     `top`/`bottom` + declared label fields each.
   - Also catalog entries for the existing full-replacement page types: `product` (product
     detail), `category` — capability `editable`, so the sidebar lists them.
   - `fixed` (greyed in UI): `cart`, `checkout`, `auth.login`, `auth.signup`, `auth.forgot`,
     `profile`, `not-found`, `contact`.
2. **Codegen — copy the themes pattern exactly**:
   - TS: extend `packages/block-kit/scripts/generate.mjs` → `src/generated/site-pages.ts`
     (typed `sitePageRegistry`, `SitePageKey`, `SitePageCapability`); export from
     `packages/block-kit/src/index.ts`.
   - PHP: extend `apps/backend/Modules/Builder/app/Console/Commands/SyncManifestsCommand.php`
     → writes `Modules/Core/site-pages.php`; add
     `Modules/Core/app/Support/SitePages/SitePageRegistry.php` mirroring
     `Modules/Core/app/Support/Themes/ThemeRegistry.php` (declaration order preserved — no
     ksort; a previous parity test failed on exactly that).
   - Parity test beside `Modules/Core/tests/Feature/ThemeRegistryTest.php`.
   - Run: `pnpm --filter @baxela/block-kit generate` then
     `docker compose exec -T app sh -lc 'php artisan builder:sync-manifests'`.
3. **Semi-page documents = page types (core reuse — no new storage)**: extend
   `BuilderPageType::isKnownType()` (`apps/backend/Modules/Builder/app/Models/BuilderPageType.php`,
   currently whitelists product/category) to also accept, for each semi page: `{key}:{zone}`
     (`products.list:top`, `products.list:bottom`, …) and `{key}:labels`. Generate the accepted
     set from `SitePageRegistry`. Existing admin `GET/PUT builder/admin/page-types/{type}/layouts/{language}`,
     public `GET builder/public/page-types/{type}/layouts/{language}`, validation, revisions all
     apply unchanged. No migration. No new owner kind.
4. **New block `page-labels`** — `contracts/blocks/page-labels.json` +
   `packages/blocks/src/page-labels.tsx` (category `meta`): a form-only block whose props are
   the per-page label fields. Renders nothing on the storefront. Register in
   `packages/blocks/src/registry.ts`. Constraint: a `*:labels` document may contain exactly one
   `page-labels` block — enforce in the save-time document validation
   (`Modules/Builder/app/Layout/DocumentValidator.php`), keyed on the page-type suffix.
5. **Overview endpoint** `GET builder/admin/site-pages` → new
   `Modules/Builder/app/Http/Controllers/Admin/SitePage/ListSitePagesController.php` returning
   `{ data: { sitePages: <catalog>, pages: <CMS pages id/title/slug per language>, languages: <active
   languages with is_default>, themes: <registry> } }` — one fetch for the sidebar. Mirror
   `ListThemesController` for the languages mapping. Route in
   `Modules/Builder/routes/api/admin.php`, name `site-pages.index`. Feature tests in a new
   `SitePagesTest.php` (or extend `ThemeLayoutTest.php`): auth required, catalog parity vs
   contract, CMS pages included.

### B. Builder `/site` editor (the independent page-builder page)

6. **`apps/builder/app/site/page.tsx` + `site-shell.tsx`**: full-screen layout, left sidebar with
   (top → bottom): language selector (store default preselected), searchable **Pages** list
   grouped — Theme chrome (Header/Footer/Home), Pages (CMS), Commerce (products/blog/brands
   entries + product/category detail), System (greyed `fixed` entries). Selection swaps the
   embedded **EditorShell** (reuse verbatim — `dynamic` import + `RequireAuth`, no editor-core
   changes):
   - home → `themeLayout {theme, region:"home"}`; header/footer likewise
   - CMS page → `page {pageId, language}`
   - semi zone → `pageType {pageType:"products.list:top", language}`; labels →
     `pageType {pageType:"products.list:labels", language}`
   - product/category detail → existing `pageType {product|category}`
   - URL state: `/site?p=<key>[&id=<pageId>][&theme=<theme>][&lang=]` so links are shareable.
7. `fetchSiteOverview()` in `apps/builder/src/api/endpoints.ts` (follow `fetchThemesOverview`).
8. Cross-links: "Site" button in the editor-shell header nav (beside Pages/Templates/Themes)
   and links on the three list pages.

### C. Admin wiring (Vvveb parity)

9. Generalize the new-tab SSO deep link: extract `useBuilderDeepLink()` into
   `apps/admin/src/shared/` from
   `apps/admin/src/features/setting/settings/hooks/use-theme-region-editor.ts` (same
   `fetchBuilderSsoTicket` + `${VITE_BUILDER_URL}/sso?ticket=&tenant=&next=` flow).
10. Theme tab (`features/setting/settings/index.tsx`): keep the three region buttons, add a
    primary **Edit theme** button for block themes → new tab `/site?p=home&theme=<value>&lang=<default>`.
11. Pages list (`features/content/pages/components/data-table-row-actions.tsx`): the existing
    `edit_layout` action becomes **"Design"** opening a new tab via the deep link
    (`next=/site?p=page&id={id}&lang=`). REMOVE the iframe route: 
    `src/routes/_authenticated/content/pages/$id/edit-layout.tsx`,
    `features/content/pages/components/layout-editor.tsx`, regenerate the route tree
    (`dbd622b4` is the precedent for committing it). Fold "Open in Builder" into this.
12. Page edit form + posts (blog) list/edit forms: **"Open in Page Editor"** button in the form
    header — pages → `/site?p=page&id=`; posts → `/site?p=blog.post`.
13. i18n: new keys in ALL 6 admin locales (`apps/admin/public/locales/{en,fa,de,es,fr,ar}/…`):
    Design, Open in Page Editor, Edit theme, sidebar group names.

### D. Storefront consumption

14. **`apps/storefront/lib/api/site-pages.ts`** (new): `fetchSitePageZone(key, zone, locale)` and
    `fetchSitePageLabels(key, locale)` over the existing public page-type endpoint, with the
    fallback chain copied from `apps/storefront/lib/api/theme-layouts.ts` (requested locale →
    store default language; states document/empty/missing; `empty` never inherits).
15. Wire five pages — top zone above / bottom zone below the coded content, rendered via
    `CmsLayoutPipeline` with `source: "site-page:{key}:{zone}"`; labels override the coded
    components' default strings via a `labels` prop:
    `app/[locale]/(shop)/products/page.tsx` (the category full-replacement layout keeps its
    existing precedence when a category filter + layout exist), `blog/page.tsx`,
    `blog/[slug]/page.tsx`, `brands/page.tsx`, `brands/[slug]/page.tsx`.
16. Site pages are theme-independent (like page-types today) — zones apply regardless of the
    active theme, including the coded Default theme. Do NOT gate them on `storefront_theme`.

### E. Verification (per the owner's standing rules)

- One heavy command at a time, `nice -n 10` prefix, never parallel suites/builds/installs.
- Iteration: scoped suites only (Builder pest file, block-kit vitest). Full backend suite ONCE
  at the end: `docker compose exec -T app sh -lc 'nice -n 10 php -d memory_limit=1G vendor/bin/pest'`
  (direct pest — `php artisan test` swallows `-d memory_limit`; 256M WILL fatalf on diff export).
- Admin: `cd apps/admin && nice -n 10 pnpm run build` (admin is NOT in pnpm-workspace.yaml —
  `pnpm --filter <admin>` silently matches nothing; the build's `tsc -b` is the real typecheck).
- Builder: `NEXT_PUBLIC_API_BASE_URL=http://localhost:8085/api/v1 nice -n 10 pnpm --filter builder build`.
- Storefront build; confirm every `[locale]` route stays `ƒ (Dynamic)` (C31).
- Browser E2E: `/site` sidebar lists the full catalog; open home region, a CMS page,
  `products.list:top`, a labels document; save a zone + label; storefront `/en/products`
  renders the zone blocks and overridden heading; blog/brand pages same; greyed entries
  unclickable; admin Design / Open in Page Editor open `/site` via SSO in a new tab; a store
  with no documents renders exactly as before.
- NEVER use `gh`, never check GitHub Actions/CI, never push. Local gates only.

## Phase 2 — live on-canvas editing (NEXT ENGAGEMENT — context only, do NOT implement now)

Architectural lessons distilled from the VvvebJs source study (github.com/givanz/VvvebJs) that
MUST shape the implementation:

1. **Editable bindings live in contracts, not DOM inference.** VvvebJs needs four lookup tables
   (tag/attribute/class/regex) to guess components; our typed documents make that unnecessary.
   Each block contract gains optional `liveEdit`: prop → selector inside the block
   (`heading` → `h1`). `BlockRenderer` (packages/block-kit) already threads `ctx.isEditing` —
   when set, emit `data-block-id` / `data-block-prop` attributes there. Selection, tree,
   breadcrumb, and property panel resolve from block ids.
2. **Overlays live in the editor host, never inside the canvas React tree.** One
   `pointer-events: none` absolutely-positioned layer above the canvas iframe holds hover
   outline + label, selection box + toolbar (drag handle, parent, duplicate, delete), and the
   drop indicator. A single `updateOverlay()` driven by scroll/resize/selection events;
   geometry from `getBoundingClientRect()` of canvas nodes.
3. **Inline text editing is a temporary fenced capability.** Double-click on a
   `data-block-prop` element → `contenteditable` + floating mini-toolbar; hover/selection
   handlers early-return inside the editing root; link navigation suppressed; Enter/Escape/
   blur commits ONE `setProp(blockId, prop, value)` document action (one undo unit per session).
4. **Drag = ghost + midpoint drop decision + single commit.** Lightweight ghost follows the
   cursor; insert index from midpoint geometry of rendered block roots; per-type rules from
   contracts (chrome vs content blocks; atomic blocks never receive children). Exactly one
   document action per drop — never mutate the document mid-drag.
5. **Undo = small inverse-able operations on the JSON document** (VvvebJs's command pattern,
   but on typed JSON). Save needs no HTML cleaning — the document is JSON; keep before/after
   filter hooks for future plugins.
6. Out of scope for Phase 2: style/CSS manager, responsive per-breakpoint property buckets,
   free-HTML edit modal, and everything in Phases 3–4.

## Phases 3–4 — OUT OF SCOPE (do not implement)

- **3. Real-storefront WYSIWYG**: canvas becomes the actual storefront page (authenticated
  iframe, real data); visual zone editing on coded pages; "edit this page" entry from the
  storefront.
- **4. Editor depth**: section/container nesting, per-breakpoint responsive properties,
  global style kit, save-selection-as-reusable-section, revision history browser.

## Guardrails

- **`apps/api` is OFF-LIMITS — absolutely no one touches it.** The NestJS port is unfinished
  work-in-progress by another track. No edits, no "small fixes", no dependency bumps, not even
  formatting. If a change seems to require touching `apps/api`, stop and report instead.
- NEVER modify the coded Default theme components (`apps/storefront/components/site-header.tsx`,
  `site-footer`, `home-coded.tsx`, …) — they are the fallback and must stay byte-stable.
- Keep the existing `product`/`category` full-replacement page-type behavior unchanged.
- Check for a port freeze ledger before editing `apps/backend/Modules/Builder`.
- The admin settings form 422s on empty `store_legal_*` fields (pre-existing bug) — during
  browser E2E, switch settings via direct API PATCH or fill the identity fields first.

## Commit policy (owner-authorized for this engagement)

**Commit every change you make, every time you finish a task.** After each sub-phase report is
approved by the reviewer, commit ALL of that sub-phase's changes (including deletions and any
newly generated files) before starting the next sub-phase. Do not leave work sitting uncommitted
in the working tree. Rules:

- Conventional commits (`<type>(<scope>): <subject>`, scope = app; `backend/builder`, `builder`,
  `admin`, `storefront`, `packages`, `monorepo` for contracts) — enforced by the local hook.
  Group by app/scope like the existing history; keep unrelated cleanups in their own `fix`/`chore`
  commit rather than riding along.
- Never commit secrets, `.env` files, or build caches (`.turbo/` is gitignored).
- **Never push.** Pushes remain the owner's explicit order — committing is authorized, pushing
  is not.

## Review protocol (how you hand work to the reviewer)

At the end of EVERY sub-phase (A, B, C, D, E), produce a phase report containing: (1) files
changed/added grouped by commit-scope, (2) scoped test results (plus the full-suite result at
E), (3) build results for admin/builder/storefront where touched, (4) browser E2E evidence
(what was opened, saved, verified), (5) any deviations from this note with reasons. Do not
proceed to the next sub-phase until the reviewer signs off — and once signed off, **commit the
sub-phase's changes** (see "Commit policy") before starting the next. The reviewer may correct
code directly between sub-phases — re-read changed files before continuing.

## Branching

Work on `feat/site-pages` cut from `main` for this engagement (Phase 1, sub-phases A–E). Phase 2
will get its own branch (`feat/live-editing`) in a future engagement after Phase 1 merges. Never
push either branch unless the owner explicitly orders it.
