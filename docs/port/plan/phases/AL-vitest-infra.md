# Phase AL — Vitest infrastructure + core suites

Written against MASTER v0.3 · Track: Tests (post-port) · Executor: agent · Depends on: parity of Core/Tenant/Auth/Contact/User/Setting (J,K,L,H complete) · Parallel with: later backend phases

## Goal

Build the deferred test stack (locked decision #10: suites are written AFTER the port) and write the first suites: core kernel + platform α modules. Vitest workspace projects, one per module, per the handoff's testing stance.

## Steps

1. **DB strategy per OQ-6** (default: PostgreSQL-only via the dev compose; parallel per-worker schemas or TRUNCATE-between-tests — benchmark, pick, record the decision in `apps/api/AGENTS.md`).
2. **Infrastructure:** vitest workspace config; `TestCase` base (app boot, tenant fixture, actor helpers `superAdminUser()`/`adminWith(perm)`/`userFixture`, `X-Cart-Token` helper); Laravel factories → TS factory functions (@faker-js/faker) — port the factories of the six modules above; `RefreshDatabase`-equivalent; HelperTrait equivalents as shared fixtures.
3. **Suite conventions** (mirroring `apps/backend/AGENTS.md`'s testing philosophy — slim, happy path + 2–3 failure guards per flow; loose payload asserts: status, `code` key, `data.id` anchors, DB state): document in `apps/api/AGENTS.md` testing section.
4. Write suites: core (error envelope families, query service, tenancy runtime, token service, idempotency, slugs), tenant (provisioning, middleware, memberships), auth (login/lockout/2FA/reset/RBAC denials), contact, user, setting (platform/tenant resolution).
5. Wire `pnpm -r test` + turbo; failing-suite policy documented.

## Verification

- Suites green repeatedly (3 consecutive runs — flake check); runtime reasonable (<~90s for this set on the 4-core machine; `nice -n 10`).
- Coverage snapshot recorded (informational, no threshold yet).

## Acceptance criteria

- [ ] Infra + conventions committed; six modules' suites green and stable.

## Ported log

(executing agent fills this in.)
