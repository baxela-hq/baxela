# Phase I — Contracts package & drift alarm

Written against MASTER v0.3 · Track: Contracts · Executor: agent · Depends on: H · Parallel with: J onward (regen runs inside every later module phase)

## Goal

Create `packages/contracts` (`@baxela/contracts`): API types generated from the NestJS swagger export via openapi-typescript, plus the drift alarm that keeps them honest. Establishes the codegen pipeline that AJ/AK later consume and that every module phase's step 15 invokes.

## Steps

1. Workspace package `packages/contracts` with generated output dir `src/generated/` + thin hand-written `index.ts` re-exports + `package.json` (`@baxela/contracts`, types entry, `exports` map). No hand-edits inside `generated/` — enforced by a header comment + lint rule.
2. **Codegen pipeline:** script `pnpm --filter @baxela/contracts gen` that (a) boots the Nest app in a scratch process with swagger enabled, (b) exports the OpenAPI JSON to a temp artifact, (c) runs openapi-typescript → `src/generated/api-types.ts`, (d) formats + writes a manifest (source swagger hash, generator version, date) into the file header. No network, no running-server dependency.
3. **Drift alarm:** `pnpm --filter @baxela/contracts check` — regenerate to a temp copy; if it differs from the committed file → fail with instructions ("run gen + commit with the feature that changed the API"). Wire into turbo `build` dependency chain for `api` (contracts regen is part of every module phase's exit).
4. First real output: Contact + Core reference endpoints included (from H/F). Sanity-check generated types: response envelope unwrapping matches the transformers' actual JSON (if openapi-typescript output fights the envelope shape, adjust the swagger response decorators in `apps/api` — never the generator).
5. **Scramble baseline (OQ-12, expanded in round 2):** export Laravel's Scramble OpenAPI (run the Laravel app, `GET /docs/api/api.json` — exact path from `config/scramble.php`) and commit as `packages/parity/goldens/openapi-laravel-baseline.json` + a `pnpm parity:openapi-diff` script (openapi-diff or equivalent) comparing Nest swagger vs the baseline. **Comparison dimensions (R2-06 — every one classified explicitly, none absorbed into a generic category):** operation presence + HTTP method; parameters (name, location `in`, requiredness, schema); request bodies + content types; response status codes, headers, response schemas; security requirements per operation; nullable/optional distinctions; binary response types incl. media type + content-disposition. **Accepted-diff categories** (each entry: category, reason, expiry-phase): `missing-path` / `missing-schema` / `missing-operation-dimension` (not-yet-ported module), `description-text` (wording only). `schema-shape`, `parameter`, `request-body`, `response`, `security` diffs are ALWAYS blockers — never accepted. These rules are the contract for AO's "accepted-diff list must be empty" gate (only `description-text` entries may survive, with owner sign-off).
6. README (consumption rules for apps: import only via `@baxela/contracts`, no deep imports; versioning: the package tracks main, no independent semver until cutover). Commit: `feat(contracts): generated API types package + drift alarm + openapi baseline diff`.

## Verification

- `gen` twice in a row → no diff (deterministic output; no timestamps beyond the manifest hash).
- Drift alarm: mutate a DTO in a scratch branch → `check` fails; revert → passes.
- openapi-diff correctly reports Contact+Core as present, everything else accepted-missing.

## Acceptance criteria

- [ ] Package, pipeline, alarm, baseline diff all green and documented.
- [ ] Loop step 15 in every later phase = `gen` + `check` + update accepted-diff list.

## Ported log

(executing agent fills this in.)
