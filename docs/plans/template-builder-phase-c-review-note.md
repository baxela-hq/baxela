# Template Builder — Phase C implementation record

Branch `feat/template-builder`. Plan of record: `docs/plans/template-builder.md`
rev 11. Step 0 spikes were run earlier on the throwaway `spike/step0-phase-c`
branch (never merged); their evidence is reused here, not re-run.

## What was built

### Task 1 — workspace (`898580fb` … `3036e9fc`)

`packages/block-kit`, `packages/blocks` and `apps/builder` joined the root
pnpm workspace; `transpilePackages` for both packages; the `@puckeditor/cli`
override in `pnpm-workspace.yaml` (inert — core never imports the CLI at
runtime, spike 5); CI jobs for packages and builder as code; exact pins
(`isomorphic-dompurify 4.4.0`, `@puckeditor/core 0.24.2`, tiptap 3.35.1 set).

### Task 2 — `@baxela/block-kit` (`84f4ce32`)

- Canonical document validator ported from PHP with identical verdicts/codes
  on the V1–V29 fixtures; zod schemas interpreted from the JSON manifests.
- Generated, committed prop/binding types from `contracts/` with a freshness
  check (`scripts/generate.mjs --check`, wired into the package tests' gate).
- `sanitizeRichText` on isomorphic-dompurify 4.4.0 configured from
  `contracts/rich-text.json`; DOMPurify ≥3.4 hook protocol (`keepAttr` /
  `forceKeepAttr` mutation). R-series corpus green.
- Money contract exactly per §3.7: verdict order amount_malformed →
  precision → overflow, one reporter per host passed to both calls, overflow
  reported once and only on that verdict. Y-series green.
- Binding query/output validators + request mappings (P/C/B/S, O-series) and
  the storefront resolution pipeline (§3.4): one request per distinct source,
  ≤6 in flight, 2,000 ms per request, 3,000 ms per document, signals
  forwarded, wrapped in React `cache()`.
- `BlockRenderer`, `BlockContext`, inert-by-default capabilities
  (`InertBlockCapabilitiesProvider`), fixture-driven document tests.

### Task 3 — `@baxela/blocks` (`37b03c6b`)

The nine first-party blocks against the owner-confirmed manifests, one
implementation each for storefront/canvas/preview (§9.4 split: newsletter is
a server wrapper + `"use client"` form leaf reading capabilities; all other
blocks are server-renderable functions; FAQ uses native `<details>`). Blocks
format money only via `ctx.formatMoney`, never touch the network, and read
data by slot with the unavailable/empty fallbacks of §3.4.

### Task 4 — `apps/builder` (`ae3c323b`)

- `src/api/base-url.ts`: `resolveApiBaseUrl` (§8.6 steps 1–5), strict-origin
  checks for `NEXT_PUBLIC_STOREFRONT_URL` / `BUILDER_MEDIA_ORIGINS`, and
  `buildContentSecurityPolicy`. Q1–Q8, Q16, Q17 unit tests.
- `src/api/client.ts`: Authorization + `X-Tenant-Id` + `Accept-Language` on
  every request, `credentials: "omit"`, 15,000 ms default / 5,000 ms for
  `bindings/resolve`, no retries, TypeError → message naming the API origin,
  401 clears the session to `/sign-in`, 422 §3.5 codes surfaced. Q9–Q11 tests.
- `src/api/endpoints.ts`: sign-in / 2FA verify, context, page layout
  GET/PUT, apply-template, bindings resolve, media list/upload, templates
  CRUD + from-page.
- `src/editor/puck-adapter.tsx` (§3.2, §9.2): document⇄Puck conversions
  (`id` spread last, `props.id` extracted, new ids generated), `$unsupported`
  placeholder that blocks saving, zone/slot aborts; manifest-driven field
  adapters (richtext always `heading: { levels: [2, 3, 4] }`; color/link/
  image as custom fields; image opens the media picker; binding slots as a
  custom provider+query field built from the provider manifests; array/
  object nest recursively). The canvas wrapper strips `id`/`puck`/
  `editMode`, sanitizes rich text, enriches images from the media map, and
  feeds resolved data via `useCanvasBlockData`.
- Canvas: `InertBlockCapabilitiesProvider`, navigation guard cancelling
  link clicks, `iframe={{ syncHostStyles: true }}` so block Tailwind classes
  apply inside the canvas, money from `createMoney` with rate `"1"` and one
  reporter (§9.2). Canvas binding data refreshes (debounced) from
  `POST builder/admin/bindings/resolve`.
- Preview (§8.5): the same three steps — `parseDocument`, editor-endpoint
  resolution, `BlockRenderer` — with `isEditing: false`, inert capabilities,
  and `Cache-Control: private, no-store` from `next.config` headers.
- Routes (§8.4): `/`, `/sign-in` (credentials → 2FA OTP → store select;
  forced enrollment directs to the admin panel), `/pages`,
  `/pages/{id}/edit?lang=`, `/pages/{id}/preview?lang=`, `/templates`,
  `/templates/{id}/edit`. Editor loads client-side (`next/dynamic`,
  `ssr: false`, spike-verified). Publish validates client-side with
  `validateDocument` before any request reaches the backend; 409 stale and
  422 codes are shown in the shell.
- `next.config.ts`: production-build validation of the API base URL (Q12),
  CSP headers, preview no-store header, standalone output (Task 1 shape).
- CI builder job now sets `NEXT_PUBLIC_API_BASE_URL` for its build step.

## Gate evidence (§11 Step C row)

Contract fixtures agree TS↔PHP (V/R/M/Y/O/P/C/B/S suites in block-kit — the
PHP sides were proven in Phase A and are not re-run here per §12's opening
decision; no backend file changed in Phase C).

Commands run locally, all green:

| Command | Result |
|---|---|
| `pnpm --filter @baxela/block-kit test` | 151 passed |
| `pnpm --filter @baxela/blocks test` | 8 passed |
| `pnpm --filter builder test` | 43 passed (Q1–Q11, Q16, Q17 units + adapter) |
| `node packages/block-kit/scripts/generate.mjs --check` | fresh |
| `eslint` in block-kit / blocks / builder | 0 errors (blocks: 5 intentional `<img>` warnings — shared blocks cannot use `next/image`) |
| `tsc --noEmit` in builder | clean |
| `NEXT_PUBLIC_API_BASE_URL=… pnpm --filter builder build` | succeeds; routes listed |
| same build **without** the variable | fails naming `NEXT_PUBLIC_API_BASE_URL` (Q12) |

End-to-end against the dev stack (`docker compose` up, API on :8085, builder
production server on host :3001):

- **API leg** (scripted): sign-in → context → pages → layout GET (revision
  0) → malformed-revision PUT returns 422 `request.revision` → PUT a layout
  (hero, bound product-grid, rich-text, faq, newsletter) → revision 1 →
  GET returns a byte-identical document → `bindings/resolve` returns
  `empty` for the featured-products source (dev DB has no featured rows;
  legitimate) → stale-revision PUT returns 409.
- **Browser leg** (Playwright/Chromium, real UI): sign-in form → `/pages`
  → open page 7 `en` in the editor → Puck mounts with Publish; canvas
  (iframe, host styles synced) renders the saved hero, product-grid empty
  state, rich text, FAQ and the inert newsletter form → edit the hero
  heading in the sidebar → Publish → `PUT …/layouts/en` 200 → "Saved." →
  reload → edited heading present in canvas → Preview shows the edited
  heading, rich text, FAQ and newsletter form. **Zero** newsletter network
  requests; zero console errors.
- **Sanitizer parity canvas↔server**: the R-corpus passes byte-identical in
  the block-kit (Node/jsdom) suite; browser-side parity for the same corpus
  was proven in the Step 0 server-components spike. The canvas additionally
  sanitizes through the same `sanitizeRichText` in its wrapper.
- **CORS preflight (Q15, local)**: `OPTIONS /builder/admin/bindings/resolve`
  from `http://localhost:3001` → 204 with
  `Access-Control-Allow-Origin: http://localhost:3001`.

Screenshots: `/tmp/opencode/gate-editor.png`, `gate-preview.png`,
`gate-pages.png` (local only, not committed).

## Deviations and notes for review

1. **`puck-adapter.tsx` instead of `.ts`.** §3.2 names one module
   `puck-adapter.ts`; the field adapters and canvas wrappers render JSX, so
   the single module is `.tsx`. Boundary unchanged.
2. **CSP gains `script-src`/`style-src`.** §8.6's table lists only
   default/connect/img/frame-ancestors; with `default-src 'self'` alone,
   Next's inline bootstrap scripts are blocked and hydration fails (seen
   live: React error #412). Following the storefront precedent
   (`apps/storefront/next.config.ts`), the builder CSP adds
   `script-src 'self' 'unsafe-inline'` (+ `'unsafe-eval'` in development
   only) and `style-src 'self' 'unsafe-inline'`. No additional *origin*
   appears, so Q16's exactness holds; the Q16 test was updated to assert
   this. Nonce-based tightening is the same tracked follow-up as the
   storefront's.
3. **Canvas richtext shape.** Spike 1 recorded publish data as HTML and
   render props as Tiptap JSON; in the real adapter the canvas render prop
   is a React **element** (Puck's inline editor). The shell therefore feeds
   canonical HTML keyed by block+field from Puck's change data (which
   carries HTML strings), and the canvas wrapper resolves rich text from
   that map, falling back to JSON→HTML conversion for object shapes. The
   field is declared `contentEditable: false` (editing happens in the
   sidebar field). JSON→HTML conversion itself is unit-tested.
4. **Production throw scoped to the build phase.** `next start`
   re-evaluates `next.config.ts`; headers are baked at build time, so the
   `NEXT_PUBLIC_API_BASE_URL` throw fires only in
   `phase-production-build` (Q12) and a built standalone server cannot
   crash on a differing runtime env.
5. **D8 untouched.** No RTL panel configuration was guessed: the editor
   inherits `dir` from the language (`fa` → rtl mirror, `en` → ltr), which
   is exactly the configuration the Persian spike measured. The owner
   decision still gates any panel-direction work.
6. **Step D carry-overs noticed here:** (a) the storefront tsconfig targets
   ES2017 while block-kit `money.ts` uses BigInt literals — Step D should
   bump the storefront target to ES2020+ (builder is already ES2022; SWC
   builds are unaffected either way); (b) the tracked
   `apps/backend/.env.example` CORS origins and production README entries
   for :3001 belong to Step D per §11 — for this gate only the local
   gitignored `.env` was extended, and the builder ran on the host rather
   than a compose service (Step D adds the service).
7. **Null-currency fallback.** When the context endpoint returns
   `currency: null` (no default currency), the editor formats with a
   placeholder USD settings object so `createMoney` still runs its
   contract. Flagged for review; a store without a default currency cannot
   price products, so this shapes canvas/preview only.
8. **Template status** select hard-codes the backend enum values
   (`draft`/`published`, verified against
   `BuilderTemplateStatusEnum`).

## Not done (by scope)

A4/§7.4 transfer work, Step D storefront renderer/admin links/Docker
services, and any backend change. No backend tests were run (§12 opening
decision). `docs/port/` untouched.

## Stop point

Phase C gate met locally. Stopping here for senior review as instructed.
