# Phase K — Auth module

Written against MASTER v0.3 · Track: Platform α · Executor: agent · Depends on: J · Parallel with: M/N (their public routes don't need auth)

## Goal

Port the Auth module (7,270 prod LOC, 39 controllers, 37 actions, 8 models, 7 migrations, 10 requests, 39 routes): token guard, **tenant-access authorization (§3.2)**, RBAC (CASL over spatie tables), **machine tokens**, OTP, 2FA, lockout, password reset, Google sign-in, sessions/token admin. The single most security-sensitive phase; owner reviews line-by-line.

Laravel source: `apps/backend/Modules/Auth/**`, `Modules/Core/app/Http/Middleware/{PermissionMiddleware}`, `Modules/Webhooks/app/Http/Middleware/EnsureMachineToken.php`, `Modules/Audit` listener wiring (B's events catalog), `docs/plans/multi-tenancy.md` §3.2 + §5, `docs/plans/security-s1-2fa.md`, `security-s4-lockout-notifications.md`, `google-sign-in.md`, Sanctum usage sites, `auth_users` + permission pivot tables in §4.4.

## Steps

1. Loop 0–4 (data): `auth_users`, permission/role pivot tables (installation-level), token table from F; entities + DDL parity.
2. **Guard & token flows** on F's token infra: login (`attempt` semantics incl. failure counters), issue/verify/revoke tokens, `auth:sanctum` equivalent guard for user/admin audiences, logout-everywhere, token abilities as actually used.
3. **Authorization boundary (§3.2 — R1-05):** `AuthorizeTenantAccess` equivalent — membership authorization runs AFTER authentication on admin routes; tenant *identification* (J/F) may have read the principal but granted nothing. Admin request → tenant + membership check → 403 envelope parity on missing/expired membership.
4. **RBAC:** permission/role entities + assignment actions; **@casl/ability factories** from permission rows; **permission guard** deriving required permission from the route name via a `@RouteName('…')` decorator registry (names byte-identical to B's route inventory); super-admin bypass (`Gate::before` equivalent) — fail-closed on unnamed/malformed routes exactly like `PermissionMiddleware` (read its code; replicate the error).
5. **Machine tokens (R1-10):** issuance/revocation with explicit abilities, `EnsureMachineToken` equivalent guard (abilities + machine rate limiting) on the `machine` audience — the four Webhooks machine endpoints (AA) authenticate through this; F's `ResolvesMachineTenant` already resolves the tenant from the token row.
6. **Flows (one sub-step each, full loop 5–13 inside):** register/verify; login+lockout (security-s4 semantics: thresholds, windows, notification trigger); password reset tokens (table + flow); OTP (channels used today); 2FA enable/verify/disable (otplib npm; recovery codes parity); Google sign-in (read the plan doc; port the id-token verification flow); profile-adjacent auth routes owned by Auth (verify against route inventory); sessions/tokens admin listing+revocation; permission/role admin CRUD.
7. **Auth↔Audit cycle resolution:** port Auth's audit listener emissions via the contract-event mechanism (how Laravel decouples — mirror it; no direct Auth→Audit import in Nest).
8. Loop 14 — parity matrix is LARGE here: every flow's happy + failure families (bad credentials, locked-out, unverified, invalid/reset-expired token, wrong permission, membership 403s, 2FA required, recovery-code burn, machine-token wrong-ability/expired). **First action: global sweep (R2-05) — unskip and verify EVERY `requiresPhase: K` spec harness-wide (J's, H's, and any others waiting on auth), via G's capability registry.** Auth specs then cover all harness actor modes (`super-admin`, `admin:<perm>`, `user:<fixture>`, `machine:<abilities>`).
9. Loop 15–16.

## Verification

- Parity matrix green incl. re-run of J's + H's authenticated specs.
- RBAC: negative tests through real routes (permission denied envelope identical); super-admin bypass proven; fail-closed route-name check proven (scratch unnamed route → rejected).
- Machine guard: wrong-ability/expired/revoked token rejected identically on a probe machine route.
- 2FA/lockout/password-reset flows Bruno-smoked; `parity:schema` allow-list shrinks by auth tables.

## Acceptance criteria

- [ ] All 39 routes ported with identical names/permissions; matrix green.
- [ ] Security-plan docs read checkmarks in ported log; owner line-review done.

## Ported log

(executing agent fills this in.)
