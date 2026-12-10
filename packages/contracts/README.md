# `@baxela/contracts` — generated API types + drift alarm

API types generated from the NestJS swagger export via
[openapi-typescript](https://github.com/openapi-ts/openapi-typescript), plus the
drift alarm that keeps them honest. This is the codegen pipeline every module
phase's loop step 15 invokes; AJ/AK later rewire admin/storefront onto it.

## Consumption rules

- **Import only from `@baxela/contracts`** — never a deep import into
  `src/generated/`.
- The package **tracks `main`**; it carries **no independent semver** until
  cutover (the API is still moving with the port).
- `src/generated/api-types.ts` is owned by the pipeline. Do not hand-edit it;
  the header marker and the eslint ignore enforce this.

## Commands

```sh
pnpm --filter @baxela/contracts gen     # regenerate src/generated/api-types.ts
pnpm --filter @baxela/contracts check   # drift alarm: fail if the committed types are stale
```

`gen` and `check` both: compile `apps/api` → boot it in a scratch process (no
HTTP listen) via `dist/openapi-export.js` → export the OpenAPI JSON →
openapi-typescript. Output is **deterministic**: two runs are byte-identical
(the header carries the swagger SHA-256 + generator version, no timestamps).

## Drift alarm wiring

`turbo.json` declares `@baxela/contracts#build` → `dependsOn: ["api#build"]`, and
the contracts `build` script is `check`. So `pnpm build` (turbo) rebuilds the
contracts whenever the API changes and **fails** if `gen` was not run and
committed — a module phase cannot build with stale contracts.

Requirements: the Nest dev database (`:5433`) and Redis (`:6378`) must be up,
because the pipeline boots the app to read its swagger.

## OpenAPI parity baseline

The Laravel side is captured as `packages/parity/goldens/openapi-laravel-baseline.json`
(Scramble, `GET /docs/api.json`). `pnpm parity:openapi-diff` compares the Nest
swagger against it across the OQ-12 dimensions with an explicit accepted-diff
list (`packages/parity/openapi-accepted-diffs.json`). See the parity README.

## Why the exporter lives in apps/api

`apps/api/src/openapi.ts` (`buildOpenApiDocument`) is shared by the dev-only
`/docs/api` mount and the exporter, so the committed types and the live docs can
never drift. The exporter (`apps/api/src/openapi-export.ts`) runs from compiled
output because Nest DI needs `tsc`'s decorator metadata (tsx/esbuild would not
emit it).
