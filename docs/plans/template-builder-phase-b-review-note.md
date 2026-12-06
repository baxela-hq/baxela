# Template Builder — Phase B (workspace migration) review note

**Scope:** Step B only, per `template-builder-phase-b-handoff.md` and plan §10.
Branch `feat/template-builder`. Task 0 spike on throwaway `spike/step0-workspace`
(`b1eaf53f`, never merged); migration commits on the feature branch. Nothing pushed.

## Spike (Task 0, Step 0 question 4)

Recorded in `docs/plans/step0-workspace-spike-result.md` on the spike branch.
Root workspace shape proven (install + filtered build + monorepo standalone);
the image build was network-blocked on the day (registry degradation). The
reviewer's `.npmrc` fix (`d0977836`, untouched since) plus one finding below
closed that gap for the real migration.

**Key finding (reviewer please note):** pnpm 11 does **not** honour the
network-tolerance keys from `.npmrc` in this setup — `pnpm config get
fetch-retries|strict-ssl|timeout` returns `undefined` on host and in container,
and build logs showed default retry windows (10s/1min, 2 retries). The same keys
in `pnpm-workspace.yaml` (camelCase: `fetchRetries`, `fetchRetryMintimeout`,
`fetchRetryMaxtimeout`, `timeout`, `strictSsl`) resolve correctly (probe:
`fetchRetries=5`, `timeout=600000`, `strictSsl=false`) and produced the expected
3-minute retry windows in the successful gate build. The workspace file now
carries them, mirroring `.npmrc`; `.npmrc` itself was not edited (owner-approved
as-is). `pnpm config get registry` → `https://registry.npmjs.org/` throughout.

## Migration (Task 1), commits on `feat/template-builder`

- `build(monorepo)` root workspace: `pnpm-workspace.yaml` (storefront only —
  builder/packages join in Step C), root `package.json` pinning
  `pnpm@11.21.0`, `node_modules/` gitignored, storefront lockfile/workspace
  removed (one root lockfile).
- `build(storefront)` production image: root manifests + `.npmrc` copied
  (commented as required on the owner's network), store+corepack cache mounts,
  `pnpm --filter storefront build`, standalone copied from
  `apps/storefront/.next/standalone`, `node apps/storefront/server.js`;
  dockerignore admits root manifests. `outputFileTracingRoot` pinned to the
  repo root in `next.config.ts`.
- `build(infra)` + `build(compose)` develop: repo-root mount, stamp-check
  entrypoint installing at the root (returning to the package dir for the CMD),
  `pnpm@11.21.0` prepared in the dev image, anonymous volumes for root +
  storefront `node_modules` and `.next`. Services still run as root (SELinux
  finding from the spike; no user-namespace changes).
- `ci(monorepo)` workflows: storefront jobs install at root
  (`cache-dependency-path: pnpm-lock.yaml`, `pnpm --filter storefront …`);
  admin job untouched. Per owner decision, no GitHub-side checks were made or
  will be made — workflows are code only, gates proven locally.
- Docs: review-note commit-count corrected (nine Phase A commits).

## Gate evidence (all local, commands as run)

1. **Root install resolves:** `pnpm install --frozen-lockfile` at root — exit 0
   (5.1s warm; cold spike install 2m 45s).
2. **Production images build:** `baxela/storefront:production` ✓ and
   `baxela/admin:production` ✓ (admin Dockerfile unchanged). The storefront
   build needed the tolerance config above plus two network retries on the
   `next`/`@next/swc` tarballs (3-minute windows, landed on last retry);
   attempts: corepack socket death (pre-fix), reboot kill mid-install,
   fetch timeout at defaults (pre-workspace-keys), then success.
3. **E2E compose stack boots:** `--profile frontend` stack up; storefront
   dev server (new root-mount arrangement, fresh volumes) answers
   `GET /en 200`, `GET /en/signup 200`.
4. **Storefront checks via workspace:** `pnpm --filter storefront lint` ✓
   (0 errors, 3 pre-existing warnings); `next build` ✓ (in-image and spike);
   Playwright suite through the filter: **8 passed, 1 failed** — the checkout
   spec stalls at the address step (`First and last name` never appears)
   against the long-lived dev database; auth/OTP/browse/search/SEO/currency
   specs pass through the new arrangement, backend logs clean. CI seeds a
   fresh DB (incl. Payment/Shipping) for this spec; classified as dev-data
   state, not workspace.
5. **Admin unchanged:** dev container answers 200 on :5173 under its untouched
   arrangement.

## For the reviewer

- The `.npmrc` vs `pnpm-workspace.yaml` tolerance-key finding above — decide
  whether `.npmrc` stays (harmless, other tooling may read it) now that the
  workspace file carries the effective copy.
- Dev-container first boot after an arrangement change needs **volumes wiped**
  (`--renew-anon-volumes` once, or `docker volume rm`): stale anonymous volumes
  from the old arrangement produced a phantom resolution and a crash loop that
  cost real debugging time. Worth a line in the develop README if you agree.
- `outputFileTracingRoot` is now explicit (spike proved auto-detection works;
  pinned per §10.3 for durability).
- Frozen items respected: six manifests untouched, `docs/port/` untouched by
  these commits, plan unmodified by me, no pushes, A4/Step C/D not started.
