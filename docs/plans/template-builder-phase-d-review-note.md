# Template Builder — Phase D implementation record

Branch `feat/template-builder`, from tip `3a29d960` (never force-pushed;
backup pushes only). Plan of record: `docs/plans/template-builder.md`
rev 11. A4/§7.4 not started; G1 untouched in the suite.

## What was built

### Task 1 — storefront renderer (`34f77c33`)

`pages/[slug]/page.tsx` now runs the §9.1 pipeline when `page.layout`
is present: `parseDocument` → `resolveBindings` (server-only, fetcher
onto `apiFetch` with `cache: "no-store"` and forwarded abort signals,
tenant host from the request) → `BlockRenderer` inside
`LiveBlockCapabilitiesProvider`, with money from `createMoney` +
`resolveMoneyContext` and one reporter (`reportCurrencyFailure`) passed
to **both** calls (§9.2 reference shape; formatter always given the
currency it formats in, never the registered `"price"` format).
No-layout pages (and, defensively, now-invalid layouts) keep legacy
`content` rendering. `ApiPage` gains `layout`/`media`; `globals.css`
sources `packages/blocks`; `isomorphic-dompurify` pinned exactly
`4.4.0`; workspace deps on both packages. Storefront tsconfig target
ES2017 → ES2022 (Phase C carry-over; verified by a full storefront
build). Storefront CSP untouched.

Also fixed while verifying (`2715f173`): the production storefront
Dockerfile never copied `packages/**`, so the image build failed
resolving `@baxela/block-kit` once the renderer landed. It now admits
the packages manifests/sources and carries the cache mounts on the
build step (§10.3 storefront row).

### Task 2 — admin links (`b9942d45`)

`apps/admin/src/shared/lib/builder-url.ts`: `builderUrlForPage(id, lang)`
builds `${VITE_BUILDER_URL}/pages/{id}/edit?lang={code}` (trailing
slashes stripped; `undefined` when unset → link not rendered). Pages
row actions gain "Open in Builder" for the panel-language layout.
`ARG`/`ENV VITE_BUILDER_URL` declared in the production admin
Dockerfile beside the seven existing args; wired in develop compose
admin environment (`http://localhost:${BUILDER_DEV_PORT:-3001}`, Q21),
prod compose build args, root env examples, admin `.env.example` /
README / `vite-env.d.ts`, en+fa `open_in_builder` strings. Admin
lockfile/setup untouched.

### Task 3 — builder Docker services (`6cf2471e` parent `ae3c323b` follow-ups)

- **Production** (`infrastructure/docker/production/builder/`):
  storefront-pattern Dockerfile — root manifests + `.npmrc`, packages
  manifests, corepack + pnpm-store cache mounts (including the build
  step; without them the build re-fetches pnpm and fails on a slow
  network — found live), `ARG NEXT_PUBLIC_API_BASE_URL` /
  `NEXT_PUBLIC_STOREFRONT_URL` / `BUILDER_MEDIA_ORIGINS`,
  `pnpm --filter builder build`, standalone copied to the runtime
  path, `node apps/builder/server.js`, port 3000, non-root user.
  Per-Dockerfile ignore whitelist admits root manifests, `.npmrc`,
  `apps/builder/**` and `packages/**`.
- **Develop** (`infrastructure/docker/develop/builder/` + compose
  service): `frontend` profile, repo-root mount, stamp-check
  entrypoint identical in shape to the storefront's, anonymous
  volumes for root/builder/packages `node_modules` and `.next`,
  `user: "0:0"`, publishes `${BUILDER_DEV_PORT:-3001}:3000`, receives
  the §8.6 env with dev defaults, depends on `web`.
- **Prod compose**: `builder` service, `baxela/builder:production`,
  args from the same `NEXT_PUBLIC_API_BASE_URL` the storefront uses,
  port `${BUILDER_PORT:-8083}:3000`.
- README rows in both docker READMEs (incl. the `BUILDER_MEDIA_ORIGINS`
  paragraph naming `builder:media-origins`), `apps/builder/README.md`
  for the host-run path.

### Task 4 — `builder:media-origins` (`6cf2471e`, the one sanctioned backend change)

Prints the API origin (`APP_URL`) and, per `MediaDiskEnum` disk, the
origin of `Storage::disk($disk)->url()` — the same call the media
gateway makes, so it cannot drift from real URLs (§8.6/Q19). The
storefront origin is builder-build config
(`NEXT_PUBLIC_STOREFRONT_URL`), noted in the command docblock rather
than invented. Tracked `apps/backend/.env.example`
`CORS_ALLOWED_ORIGINS` gains the `:3001` builder origins (Phase C
carry-over).

### Task 5 — H series + CI wiring (`2da64f71`)

`.github/workflows/h-php-fpm.override.yml` +
`h-worker-pool.conf` (`pm = static`, `pm.max_children = 1`,
`BUILDER_TEST_FAULTS=1`): lives with the CI job, never in a shipped
compose file. `ci.yml` gains the `builder-h` job, the Q12
builder-image-must-fail step, and the Q22 admin-image bundle checks —
all as code only, never observed on GitHub.

### Builder fixes found during the gate

- `d93a24b6`: the Q12 production throw now also keys off the CLI
  command — Docker builds load `next.config` without `NEXT_PHASE`
  (build must still fail, Q12), while `next start` loads without it
  too and must not crash a built app.
- `fd8c8b7c`: prune empty optional text/textarea/link fields at
  publish — Puck holds `""` for untouched optionals, which the
  canonical validator rejects (min length 1), so a fresh block could
  not publish (found live in the fa demo).
- `d939fb5d`: the §8.6 `securitypolicyviolation` banner Phase C
  didn't build — editor + preview now name the blocked origin with
  the remediation sentence and report `media_origin_blocked`
  (console diagnostics; no reporting endpoint exists).

### Step 0 close-out

`step0-spike-puck-runtime.md` and `step0-spike-server-components.md`
written from the spike-branch evidence plus Phase C/D confirmation
(`82ed16e1`). Persian demo evidence (`f802457b`):
`step0-spike-persian-demo.md` + `step0-assets/puck-fa-phase-d*.png` —
live fa editor (mirrored chrome, Hero dragged in, Persian heading
saved at layout revision 2). **D8 stays the owner's decision; nothing
was flipped.**

## Gate evidence (§11 Step D row), run locally

| Item | Evidence |
|---|---|
| 1. Layout renders on storefront; legacy intact | Builder edit (heading → "Phase D Storefront Sale") → Publish 200 → `http://localhost:3100/en/pages/privacy-policy` shows edited heading + rich-text + FAQ; `/en/pages/shipping-delivery` (no layout) renders legacy paragraphs. Also verified in the production storefront image (standalone smoke: page 200 with the edited heading) and in the dev compose storefront container. |
| 2. Q series | Builder units Q1–Q11, Q16, Q17 green (46 tests incl. banner extraction). Q12: host build and Docker image build both fail without the variable, succeed with it. Q13/Q14/Q21: `docker compose config` (dev: builder `3001:3000`, base follows `BACKEND_APP_PORT`, admin `VITE_BUILDER_URL` follows `BUILDER_DEV_PORT`; prod: builder `8083:3000` with the storefront's `NEXT_PUBLIC_API_BASE_URL`). Q15: preflight from `:3001` → 204 + `Access-Control-Allow-Origin`. Q18: local run below. Q19: command prints `s3 http://localhost:9000` under `AWS_URL` override, `public`/api origins otherwise. Q20: helper shape per §10.3 (admin has no unit harness; bundle-verified via Q22). Q22: admin image with arg contains `https://builder.example.com`, without arg doesn't. |
| 3. H1–H6 executed | Through the one-worker override: H1 worker recorded (pid 36); H2 memory fault → 500; H3 same worker after; H4 exit fault → same worker after; H6 `provider_timeout` ~1.6 s same worker. H5: `pg_stat_activity` shows 0 `idle in transaction`, fresh connection `statement_timeout = 0`. The shipped Pest test passes (8 assertions) after the minimal repair below. |
| 4. All three production images | storefront ✓ (+ standalone smoke), admin ✓ (both Q22 variants), builder ✓ (standalone smoke; CSP contains the `BUILDER_MEDIA_ORIGINS` arg value from the baked manifest). |
| 5. E2E stack boots with builder | Dev compose: builder + storefront containers booted (first-start installs completed despite a degraded registry; progress made in anonymous volumes), builder serves `:3001/sign-in` 200 through the published port, storefront serves layout pages on `:3000`. `builder:media-origins` prints expected origins (above). |
| 6. `composer analyse` | Clean (run once over the command — the only backend production file D touches). No backend test suites run; the single H Pest test ran as Task 5 requires. |

### Q18 local scenario

Fixture PNG served on `:9000` and `:9001`; a probe media row on the
`s3` disk (dev DB only) attached to page 7's hero; app restarted with
`AWS_URL` override (`/tmp` file, not committed). Builder built with
`BUILDER_MEDIA_ORIGINS=http://localhost:9000`: preview loads the image
(`naturalWidth=1`, no banner). App repointed to `:9001`: image blocked
(`naturalWidth=0`), banner reads "Images from http://localhost:9001
are blocked … Add it to BUILDER_MEDIA_ORIGINS and rebuild the
builder." Dev state restored afterwards (override off, hero image
removed, layout revision 11).

## Deviations and flags for review

1. **H test repair (beyond the one sanctioned backend file).**
   `PhpFpmLifecycleTest` called `assertOk()` — a `TestResponse`-only
   method — on HTTP-client responses, so it could not pass anywhere
   as shipped (verified against the installed Laravel). Replaced with
   status expectations (3 lines). No production code touched; this
   made the sanctioned Task 5 local run executable. Flagging because
   §12's rule is "no backend tests" and Task 4's exception was scoped
   to the artisan command.
2. **Builder `next start` vs standalone CSP.** `next start`
   re-evaluates `next.config.ts` at runtime, so the host-run path
   needs `BUILDER_MEDIA_ORIGINS` in its runtime env; the standalone
   server uses the baked routes manifest (verified in the image
   smoke). The prod compose service passes the value as a build ARG
   only, which is correct for standalone — noted so nobody "fixes"
   it into runtime env confusion later.
3. **Storefront prod Dockerfile** gained `packages/**` admission +
   build-step cache mounts (`2715f173`) — required by the renderer,
   per §10.3's storefront row; Phase B's file predated packages.
4. **Prod compose builder** also passes `NEXT_PUBLIC_STOREFRONT_URL`
   (Dockerfile declares the ARG per §10.3's builder row; the compose
   row lists only the other two args, defaulted empty here).
5. **Dev-data touched for gates** (local DB only, nothing committed):
   admin password reset to the `.env` value (had drifted), a `fa`
   language row seeded (id 64, matching the seeded fa translations —
   only `en` existed) for the D8 demo, the Q18 probe media row, gate
   layouts on pages 6 (fa) and 7 (en). The gitignored local
   `.env.production` was created from the example for `compose
   config` validation.
6. **Network degradation during the gate** (environmental, not code):
   registry.npmjs.org / Docker Hub were intermittently unreachable —
   container first-boot installs took ~1 h of retries and one builder
   image rebuild needed four attempts. All completed from warm caches.

## Stop point

Step D gate met locally. Stopping here for senior review. A4 (D11
approved) is next and separate.
