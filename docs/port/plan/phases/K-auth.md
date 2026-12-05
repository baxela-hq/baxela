# Phase K — Auth module

Written against MASTER v0.1 · Track: Platform α · Executor: agent · Depends on: J · Parallel with: M/N (their public routes don't need auth)

## Goal

Port the Auth module (7,270 prod LOC, 39 controllers, 37 actions, 8 models, 7 migrations, 10 requests, 39 routes): token guard, RBAC (CASL over spatie tables), OTP, 2FA, lockout, password reset, Google sign-in, sessions/token admin. The single most security-sensitive phase; owner reviews line-by-line.

Laravel source: `apps/backend/Modules/Auth/**`, `Modules/Audit` listener wiring (B's events catalog), `docs/plans/security-s1-2fa.md`, `security-s4-lockout-notifications.md`, `google-sign-in.md`, Sanctum usage sites, `auth_users` + permission pivot tables in §4.4.

## Steps

1. Loop 0–4 (data): `auth_users`, permission/role pivot tables (installation-level), token table from F; entities + DDL parity.
2. **Guard & token flows** on F's token infra: login (`attempt` semantics incl. failure counters), issue/verify/revoke tokens, `auth:sanctum` equivalent guard for user/admin audiences, logout-everywhere, token abilities as actually used.
3. **RBAC:** permission/role entities + assignment actions; **@casl/ability factories** from permission rows; **permission guard** deriving required permission from the route name via a `@RouteName('…')` decorator registry (names byte-identical to B's route inventory); super-admin bypass (`Gate::before` equivalent) — fail-closed on unnamed/malformed routes exactly like `PermissionMiddleware` (read its code; replicate the error).
4. **Flows (one sub-step each, full loop 5–13 inside):** register/verify; login+lockout (security-s4 semantics: thresholds, windows, notification trigger); password reset tokens (table + flow); OTP (channels used today); 2FA enable/verify/disable (otplib npm; recovery codes parity); Google sign-in (read the plan doc; port the id-token verification flow); profile-adjacent auth routes owned by Auth (verify against route inventory); sessions/tokens admin listing+revocation; permission/role admin CRUD.
5. **Auth↔Audit cycle resolution:** port Auth's audit listener emissions via the contract-event mechanism (how Laravel decouples — mirror it; no direct Auth→Audit import in Nest).
6. Loop 14 — parity matrix is LARGE here: every flow's happy + failure families (bad credentials, locked-out, unverified, invalid/reset-expired token, wrong permission, 2FA required, recovery-code burn). Include the unskipping of J's authenticated specs (first action per J's gate note). Auth specs then cover all actor modes the harness needs (`super-admin`, `admin:<perm>`, `user:<fixture>`).
7. Loop 15–16.

## Verification

- Parity matrix green incl. re-run of J's authenticated specs.
- RBAC: negative tests through real routes (permission denied envelope identical); super-admin bypass proven; fail-closed route-name check proven (scratch unnamed route → rejected).
- 2FA/lockout/password-reset flows Bruno-smoked; `parity:schema` allow-list shrinks by auth tables.

## Acceptance criteria

- [ ] All 39 routes ported with identical names/permissions; matrix green.
- [ ] Security-plan docs read checkmarks in ported log; owner line-review done.

## Ported log

(executing agent fills this in.)
