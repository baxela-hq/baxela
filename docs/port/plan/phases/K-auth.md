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

## Ported log — PARTIAL (2026-12-12)

**Phase K is not complete.** Executed on `port/k-auth` @ `f2c8a64c` (freeze `1884268c`). Shipped: **loop 0** (inventory re-run; **drift**: Auth 7600/4025/41/35/8/7/11/10/41 → Audit,Core — larger than the phase file's stale numbers; the completion pass ports the tree at freeze) and the **RBAC-core data layer** — `auth_users`, `auth_permissions`, `auth_roles`, `auth_model_has_roles`, `auth_model_has_permissions`, `auth_role_has_permissions` (byte DDL parity: functional lower-email unique, spatie-teams partial-unique + team indexes, composite model pivots). `parity:schema` **PASSED** (allow-list −6); `api` typecheck+lint green.

**Not done:** guard + token flows, `AuthorizeTenantAccess` (§3.2), RBAC guard + CASL factories + super-admin bypass + fail-closed route-name check, machine-token guard, all 41 routes, every flow (register/lockout/reset/OTP/2FA/Google/sessions/permission-role CRUD), the R2-05 sweep, and inherited leftovers a–h from the J reviews. Auth data beyond RBAC (5 tables: otp_codes, sign_in_lockouts, social_accounts, two_factor_challenges, user_devices) remains allow-listed. No auth parity specs; `openapi-diff`/contracts unchanged (no new ops).

**Leftover for K-completion:** everything except the 6 RBAC tables; plus the real `AccessGateway` (dev stand-in still registered), fixture actors for the harness auth modes, row-lock helper, provisioning transaction, unique-slug 422, default-tenant owner seeding, onboarding throttle.

## Senior review addendum — K partial (2026-12-12, code @ f2c8a64c)

Verified: schema gate re-run PASSED (allow-list −6); typecheck + lint + full build (4/4) green. DDL cross-checked against the live oracle — index-by-index and constraint-by-constraint byte parity, including the functional `users_email_lower_unique` (both DBs normalize to `lower((email)::text)`), the spatie `auth_roles_platform_unique` partial + team unique, composite pivot PKs incl. `model_type`, and FK cascades. The inventory drift claim reproduced exactly (Auth 7600/4025/41/35/8/7/11/10/41 → Audit,Core — the phase file's header numbers are stale; the completion pass ports the tree at freeze `1884268c`). Every architecture citation in the completion note was verified against source and is ACCURATE: PermissionMiddleware's fail-closed regex + `Str::after('api.')` + assertAdminAccess→userCan ordering; EnsureMachineToken's bearer-only/wildcard-rejection/raw `{"message":"Machine routes require a scoped bearer token."}` 401; AuthorizeTenantAccess's MODE_TENANT requirement, super-admin bypass (suspended included), isMembershipActive, suspended-store denial; AccessGateway's PermissionDoesNotExist→false, `Str::password(32)` inert accounts, `lockForUpdate`, and exactly **22** per-module admin wildcards incl. the narrower `tenant.admin.memberships.*` (the global `*` is never seeded).

No code defects found in the delivered slice. Verdict: **partial, J.1-style** — a dedicated completion pass carries the entire security surface and the owner's line review.

## Ported log — K pass 2 (2026-12-10) — STILL PARTIAL

Executed on `port/k-auth` @ `93a80b86` (freeze `1884268c`). Added the 5 remaining auth migrations (`auth_otp_codes`, `auth_sign_in_lockouts`, `auth_social_accounts`, `auth_two_factor_challenges`, `auth_user_devices`) → **all 11 auth tables now have byte-parity DDL**. Fix during verification: `failed_attempts BIGINT` default must be `'0'::bigint` (not `0`). `parity:schema` **PASSED** (allow-list −5; −11 total for Auth); `api` typecheck+lint green.

**Still not done:** auth entities + `AuthModule`; real `AccessGateway` (dev stand-in remains); token / tenant-access / permission / machine guards; RBAC + super-admin bypass + fail-closed route-name check; machine tokens; all 41 routes; all flows; the R2-05 sweep; completion of leftovers a–h; security plan docs (`security-s1-2fa`, `security-s4-lockout-notifications`, `google-sign-in`) **unread**. No new deps; no auth specs; `openapi-diff`/contracts unchanged; no build this pass.

**Architecture citations for the implementing pass** (review-verified, ground truth): `PermissionMiddleware.php:31-62`, `AuthorizeTenantAccess.php`, `EnsureMachineToken.php` (raw 401 body), `AccessGateway.php` (22 wildcards, inert accounts, `lockForUpdate`, `PermissionDoesNotExist`→false).

## Senior review addendum — K pass 2 (2026-12-10, code @ 93a80b86, merged to main fast-forward)

Every claim re-verified, plus the two gates the pass itself had not run:

- `parity:schema` re-run **PASSED** (findings 2431, FAILING 0 — the sole accepted divergence is the pre-existing core idempotency CHECK cast-order difference, untouched by this pass).
- `api` typecheck + lint green; **`pnpm build` 4/4**; contracts check **up to date** (`0d94d063…`, unchanged from J.2); `parity:openapi-diff` **0 blockers / 433 accepted-missing** (nest ops 41, unchanged).
- **`parity:check` PASS 18 · DIFF 0 · SKIPPED 47 · ERROR 0** — replayed against the k-auth worktree's own compiled app on :8090; identical to J.2's baseline, zero regressions. All 11 migrations confirmed applied to `baxela_nest` (`migration:show` ids 22–32 all `[X]`).
- DDL cross-checked against the live oracle column-by-column and constraint/index-by-name: `attempts INTEGER`, `failed_attempts BIGINT DEFAULT '0'::bigint` (both tables), `mobile VARCHAR(11)`, `provider VARCHAR(32)`, `provider_user_id VARCHAR(191)`, `device_name VARCHAR(100)`, `CHAR(64)` hash PKs, enum CHECK arrays (`email,mobile` / `verify_email,forgot_password`, in order), both social uniques, the devices unique, `ON DELETE CASCADE` FKs, and the `locked_until` / `user_id,type` / `expires_at` / otp email+mobile indexes — byte parity, names exact. `baxela_backend` untouched.
- Exactly 2 commits beyond `main` @ `1884268c`; worktree clean; no stray files.

Corrections to the hand-back note (documentation-level; **no code defects found**):

1. "animation of leftovers a–h" → "completion of leftovers a–h" (typo; fixed in the log above).
2. Calendar drift: both K passes ran **2026-12-10** (commits `f2c8a64c` 21:26 and `93a80b86` 21:55 +0330); the earlier "(2026-12-12)" stamps in this file are two days early. The `2026_12_12_*` migration filename prefixes share the drift — **kept as-is**: unique and correctly ordered after every existing migration; renaming would churn a verified `baxela_nest` migrations table for zero functional gain. New sections use the real date.

Merged: `main` fast-forward `1884268c → 93a80b86` (I/J precedent). Verdict: **still partial, exactly as disclosed** — the entire security surface remains for the K-completion pass; nothing security-sensitive was delivered, so the owner's line-review requirement attaches to that pass, not this one.

## Ported log — K-completion pass 1 (2026-12-10) — PARTIAL

Executed on `port/k-auth` @ `3e6f54a1` (base `93a80b86`; freeze `1884268c`; full-workspace build 4/4). Shipped: **auth entities + `AuthModule` wiring** (all 11 tables) and the **real `AccessGateway`** replacing J's dev stand-in.

- **Real `AccessGateway`** (`AccessGatewayImpl`, 13-method interface unchanged) registered under `GATEWAY_TOKENS.AUTH_ACCESS`; `core/gateways/dev-default-access.gateway.ts` deleted. Ports: `userCan` (spatie `WildcardPermission` index over team-scoped role/direct permissions, `Gate::before` super-admin short-circuit, fail-closed); `isPlatformSuperAdmin`/`adminUserIds`/`tenantAdminUserIds` (morph-disciplined pivot queries, §10 row 103); `getUserEmailsByIds`/`getUserIdsByEmails`/`listUserIds`; `ensureUserByEmail` (case-insensitive + inert `is_active=false` account, bcrypt `hashed` cast via `bcryptjs`); `lockUser` (`SELECT … FOR UPDATE`); `seedTenantRoles` (**exactly 22** per-module admin wildcards + one tenant-scoped `owner` role — never a global `*`); `assignTenantRole`/`syncTenantMemberRoles` (reject platform/foreign roles; team-scoped pivots).
- All 11 auth entities are installation-level (`platformTier()`); their repositories extend `TenantRepository` and pass through in every mode.
- **Verification:** boot logs `AccessGateway: real`; `parity:schema` PASSED (`findings 2431, FAILING 0`, allow-list −11 held); `parity:check` **PASS 18 · DIFF 0 · SKIPPED 47 · ERROR 0** (no regression); `api` typecheck + lint + full `pnpm build` **4/4**; SQL smoke against `baxela_nest` exercised the pivot queries (fixture cleaned up). A **wildcard-index defect** found during smoke (JS arrays pass by reference vs PHP copy-on-write → fail-**open** on e.g. `catalog.public.*`) was fixed in `support/wildcard.ts`.
- **Deps added:** `bcryptjs` (Laravel `hashed` cast parity).
- **Not done — the entire security surface:** the four guards (token, tenant-access §3.2, permission, machine), RBAC **CASL** factories + fail-closed route-name check, machine-token issuance/revocation, **all 41 routes**, every flow (register/verify, login+lockout, password reset, OTP, 2FA, Google, SSO, sessions, permission/role CRUD), the **R2-05 sweep** (no fixture actors), and J-leftovers a–h. No auth parity specs; `openapi-diff`/contracts unchanged (no new ops).
- **Security docs:** `security-s1-2fa.md` and `security-s4-lockout-notifications.md` read in full, `multi-tenancy.md` §3.2 + §5 read; `google-sign-in.md` not yet read.
- **Unblocked for pass 2:** the real gateway makes leftover **(f)** (default-tenant owner memberships/roles) and **(h)** (J-era K-owned gaps) actionable.

## Senior review addendum — K-completion pass 1 (2026-12-10, code @ 1e29322a, merged to main fast-forward)

Every gate claim re-run green on the delivered code: `parity:schema` PASSED (2431/0, sole accepted divergence pre-existing); `parity:check` **18/0/47/0** replayed against the worktree's own compiled app; typecheck + lint; `parity:openapi-diff` 0 blockers/433; build 4/4. Boot claim reproduced: `gateway resolution map (3 registered): TenantGateway: real, StoreSelectionGateway: real, AccessGateway: real`. Fixture cleanup confirmed (all auth tables empty in `baxela_nest`); `baxela_backend` untouched.

Source verification (all against `apps/backend` @ freeze `1884268c`):

- `AccessGatewayImpl` vs `AccessGateway.php` method-by-method: the **22 wildcards verbatim** (incl. `carousel.admin.*` and the narrower `tenant.admin.memberships.*`); `ensureUserByEmail` canonicalization + inert account + unique-race adoption; `lockUser` FOR UPDATE; `seedTenantRoles` firstOrCreate×22 + `owner` role + sync; assign/sync tenant gating with team-stamped pivots.
- `support/wildcard.ts` vs vendor `spatie/laravel-permission/src/WildcardPermission.php` — faithful, including the comma-subpart fall-through and blank-part throw. The pass's self-caught by-reference defect (fail-open) is exactly the subtle PHP→JS divergence this review targets; independently confirmed fixed (the `parts.slice()` copies).
- Pivot queries vs `PlatformRoleAssignment.php` + spatie teams: any-pivot distinct (`adminUserIds`), NULL-team **role** join (`holdsSuperAdmin`), team-scoped `IS NOT DISTINCT FROM` (`permissionNamesForUser` — resolves role-derived grants too, not just direct, matching spatie `can()`).
- Entities: all 11 consts/decorators match the DDL; installation-level `platformTier()` classification correct (§4.4); `USER_MORPH_TYPE` matches the live oracle's pivot rows. Sole new dep: `bcryptjs@3.0.3`.

**Oracle fact for pass 2:** the oracle stores platform super-admin as role `tenant_id NULL` + **pivot `tenant_id = 1`** (the default tenant; users 1 and 2 hold it) — `model_has_roles.tenant_id` is NOT NULL with a `>= 0` CHECK, so leftover (f)'s seeding must write the default-tenant id into the pivot, never NULL.

Fixed in review (`1e29322a`, gates re-run green after):

1. **`userCan` catch-all swallowed unexpected errors as `false`** (403); Laravel catches ONLY `PermissionDoesNotExist` — and on the wildcard path an absent checked name simply misses the index. Removed the try/catch: unexpected errors now render the 500 envelope as in Laravel.
2. **Role-not-found 404 parity** — `Role::findOrFail` renders the generic `http.404` envelope; the port threw generic Errors (500). Both `assignTenantRole` and `syncTenantMemberRoles` now throw `NotFoundException`.
3. **User-not-found 404 parity** — `User::findOrFail` precedes both mutations in Laravel; the port would have FK-violated (500). Added `existsById` checks (Laravel pays the same SELECT).

Flagged for pass 2 (not defects): (a) `bcryptjs` writes `$2b$` where PHP writes `$2y$` — bcryptjs verifies both, but confirm `$2y` acceptance once in the login flow; AD transfer imports will bring `$2y$` hashes. (b) `lockUser` outside a caller transaction is a statement-scoped lock — the provisioning transaction (leftover c) is its real consumer.

Merged: `main` fast-forward `93a80b86 → 1e29322a`. Verdict: **partial, exactly as disclosed** — guards, RBAC runtime wiring, machine tokens, 41 routes, flows, R2-05 sweep and leftovers a–h remain for pass 2.

## Ported log — K-completion pass 2 (2026-12-11) — PARTIAL

Executed on `port/k-auth` @ `2fd1b8c1`→`53cc4397` (base `1e29322a`; freeze `1884268c`). Shipped the **guard stack**, **sign-in / sign-out / me**, the **R2-05 sweep** of 14 specs, and the J-leftovers it unblocked.

**Guards (all cited against the Laravel source at freeze):**

- **`AuthTokenGuard`** (`modules/auth/guards/auth-token.guard.ts`) — auth:sanctum equivalent. For `admin|user|onboarding` audiences a valid, unexpired bearer whose owner is a user is required, else 401 (`http.401`); the principal is stashed in the request context (grants nothing). Resolves the token through `PrincipalResolver` (core) reusing F's `findToken`/sha256 semantics.
- **`PermissionGuard`** (`permission.guard.ts`) — byte-faithful port of `Modules/Core/app/Http/Middleware/PermissionMiddleware.php:29-57`: fail-closed regex `^api\.[^.]+\.admin\.[^.]+(\.[^.]+)*$` → 403; `permission = name.slice('api.'.length)` = `Str::after`; then `AuthorizeTenantAccess`, then `AccessGateway.userCan` (team context = `context.tenantId()`).
- **`AuthorizeTenantAccess`** (`support/authorize-tenant-access.ts`) — port of `Modules/Core/app/Support/Tenancy/AuthorizeTenantAccess.php`: MODE_TENANT required else 403 `core.tenant.membership_required`; super-admin bypass returns early (suspended included); `TenantGateway::isMembershipActive` per request; suspended store denies members.
- **`MachineTokenGuard`** (`machine-token.guard.ts`) — port of `Modules/Webhooks/app/Http/Middleware/EnsureMachineToken.php`: bearer-only, rejects wildcard `*`/expired/inactive owner with the **RAW** body `{"message":"Machine routes require a scoped bearer token."}` 401 via `MachineTokenRejectedFilter` (registered ahead of `AllExceptionsFilter` in `main.ts`). **Not yet proven on a route** (the four machine endpoints land at AA).

**Flows:** `SignInAction` (password → lockout → token) + S.4 lockout (`SignInLockoutRepository` + `SignInLockoutService`, DB-row semantics), `SignOutAction` (revoke current token), `MeAction`. Routes registered byte-identically: `POST /api/v1/auth/public/auth/signin` (`api.auth.public.auth.signin`), `GET /api/v1/auth/user/account/me` (`api.auth.user.account.me`), `POST /api/v1/auth/user/account/sign-out` (`api.auth.user.account.sign-out`). Nest ops 41 → **44**.

**Leftovers completed:** (a) `preAuthPrincipal` — `ResolveTenantGuard` now resolves the bearer's user via `PrincipalResolver` (identification only). (b/f) Auth seeder (`auth_users` + super-admin pivot with `tenant_id = 1` per the oracle fact + owner role + the 22 wildcards) and Tenant seeder owner memberships; SEED_ORDER now `Core, Auth, Tenant, Contact`. (c) `SignInLockoutRepository` uses `SELECT … FOR UPDATE` under a transaction.

**R2-05 sweep:** harness auth minting implemented (`packages/parity/src/http.ts` — real sign-in per side, cached; machine minting stubbed via the admin endpoint). `capabilities` unchanged (K not marked complete). **14 specs unskipped** (13 net new PASS): core `error-unauthorized` + `error-invalid-filter` + 6 `pagination-failed-jobs-*`, contact `error-unauthorized` + `admin-message-not-found`, tenant `admin-tenants-list/show`, `admin-domains-list`, `admin-memberships-list`. `parity:check` **PASS 32 · DIFF 0 · SKIPPED 33 · ERROR 0** (was 18/0/47/0).

**Gates:** `parity:schema` PASSED (2431/0, allow-list −11 held); `parity:openapi-diff` **0 blockers / 430 accepted** (3 retired; 3 swagger 401/422 decorators added to fix blockers); contracts gen ×2 deterministic (`9ac1240c…`) + `check` green; api typecheck + lint + full `pnpm build` **4/4**.

**Real defects surfaced (not K's to fix, left skipped):** contact admin **list** endpoints return raw camelCase entity fields (`createdAt`/`ipAddress`) + descending order vs Laravel's snake_case mapper — `admin-list-messages`/`admin-list-subscribers` stay `requiresPhase: K` pending an H fix.

**Still NOT done:** 2FA sign-in branch (fails CLOSED with a loud 500 when `AUTH_TWO_FACTOR_ENABLED=true` and the account is enrolled/forced — never bypassed), OTP + password-reset + Google + SSO flows, sessions admin, permission/role admin CRUD, the remaining 37 routes, machine-token issuance + rate limiting + the AA endpoints, RBAC/CASL factories + a fail-closed route-name probe, the full sweep (34 skipped), and J-leftovers (d) row-lock helper for the last-owner invariant, (e) provisioning transaction, (g) onboarding throttle — all still open. `google-sign-in.md` unread.

**Deviations (documented for the line review):** sign-in's S.1 2FA branch fails closed (500) rather than issuing a token; the S.4 per-email cache gate is not ported (the invariant lives in the row lock); `issueToken` is sequential, not one transaction (the lockout boundary read is not row-locked with token issuance); sign-in `settings` is emitted as nulls (no real CoreGateway yet); the auth actor fixtures rely on `PARITY_*_EMAIL/PASSWORD` env plus `AUTH_TWO_FACTOR_ENABLED=false` (both documented in `apps/api/.env.example`). RBAC proven by a reversible probe: owner without super-admin → `tenant.admin.tenants.list` 403 / `tenant.admin.memberships.list` 200.

## Senior review addendum — K-completion pass 2 (2026-12-11, code @ d8e02546, merged to main fast-forward)

Every gate claim re-run green with BOTH actor envs set (`PARITY_SUPER_ADMIN_*` + `PARITY_ADMIN_*` — the busy admin-memberships-list ERROR without them is env, not code): `parity:check` **PASS 32 · DIFF 0 · SKIPPED 33 · ERROR 0** (replayed against the worktree's own compiled app), `parity:schema` PASSED, `parity:openapi-diff` 0 blockers/430 (ops 44), typecheck + lint + build 4/4; boot map reproduced (3 gateways real). Fixture state verified by SQL: users 1–2 (info@/admin@baxela.com, matching the oracle's accounts), roles 1–2 (super-admin NULL-team + owner tenant 1), pivots tenant_id=1 for BOTH roles (the RBAC probe was restored), 22 wildcard permissions, owner memberships — clean. bcryptjs `$2y$` verification proven live (oracle sign-in minted the goldens). `baxela_backend` untouched beyond harness login rows.

Source verification (against `apps/backend` @ freeze `1884268c`): `PermissionGuard` ≡ `PermissionMiddleware.php:29-57` (regex, `Str::after`, assert→userCan ordering, 403s); `AuthorizeTenantAccess` ≡ the class (MODE_TENANT / early super-admin return incl. suspended / per-request isMembershipActive / suspended denial); `MachineTokenGuard` + dedicated filter ≡ `EnsureMachineToken` (bearer-only, wildcard/expired/inactive rejections, RAW 401 body — Nest global filters run last-registered-first, so the registration order is correct); `AuthTokenGuard` 401 envelope golden-proven; `SignInAction` orchestration ≡ `SignInAction.php` + `CompleteAuthenticationAction::issueToken` (incl. `remember ?? true`, one-token-per-device, is_active re-check, device fallback); S.4 lockout ≡ `SignInLockoutService.php` (hash-key D1, bootstrap+FOR UPDATE D2a, zero-writes-under-lock D2e, clear-then-check D2f/D2h, window=duration D2i, uniform unknown-email rows D9); exceptions + lang byte-identical (401/400/429+retry-meta/503); seeders replicate the oracle's super-admin pivot convention.

Fixed in review (gates re-run green after):

1. **`e6ee9ab4` — contact admin lists bypassed the mapper AND inverted Laravel's ordering.** The controllers passed raw entities (camelCase + `tenantId` leak) and the kernel `trailingSorts` append AFTER requested sorts, while Laravel's explicit `->orderBy(id,'desc')` is PRIMARY (requested sorts are secondary — verified against spatie's append semantics). Both lists now map every row through the admin mappers and apply the primary `id DESC` before `query.apply`. Oracle goldens recorded for both specs; they stay `requiresPhase: K` because the REMAINING gap is fixture parity (oracle demo rows vs harness-written rows on nest) plus id/timestamp normalize rules — spec-authoring work for the next pass, not normalizable drift (row-content equality is a real parity concern; MASTER's normalizer-safety rule applies).
2. **`d8e02546` — sign-in dispatched NO events (undisclosed).** Laravel's `dispatchEvents` emits `UserSignedInEvent` (cart-merge dependency) + `NewDeviceSignInEvent` after issuance; the port returned without either. Now emitted post-issuance with `device_is_new` carried on the result exactly like Laravel's returned object (the resource ignores it); `NewDeviceSignInEvent.locale` is `null` until a locale config exists (Laravel passes `APP_LOCALE`, default `en`) — flagged for Z's listeners.

Nit for the flows pass: the port's lang catalog carries `two_factor.not_enrolled`/`already_enrolled` + `sso.*` keys absent from Laravel's `errors.php` at freeze — confirm against `ErrorCodeEnum` when those flows port (likely newer codes).

Merged: `main` fast-forward `1e29322a → d8e02546`. Verdict: **partial, as disclosed** — the guard stack, sign-in/out/me and the first sweep tranche are solid; 2FA/OTP/reset/Google/SSO/sessions/machine issuance, 37 routes, CASL factories, leftovers d/e/g and the fixture-parity specs remain.

## Ported log — K-completion pass 3 (2026-12-11) — PARTIAL

Executed on `port/k-auth` @ `09c0b2fa` (base `d8e02546`; freeze `1884268c`). Shipped the **machine-token surface (R1-10) + a proven machine-guard probe** — the reviewer's item 6 — leaving 2FA/OTP/reset/Google/SSO/sessions/CRUD and the sweep for the next pass.

**Machine tokens (3 routes, byte-identical):** `POST /api/v1/auth/admin/machine-tokens` (`api.auth.admin.machine-tokens.create`, 201), `GET …/machine-tokens` (`.list`), `DELETE …/machine-tokens/{id}` (`.revoke`, 204). Nest ops 44 → **48**.
- `CreateMachineTokenAction` ports `CreateMachineTokenController`: `Rule::exists` on `user_id` → **422** (not 404 — matching the FormRequest, not `findOrFail`); the token is bound to the context tenant (`tenant_id`, never a header) with explicit abilities; `MachineTokenDto` enforces the default-deny allow-list (`orders.read`/`products.read`) so a `*` token is unmintable.
- `ListMachineTokensAction` ports the deliberately **un-scoped** query verbatim (`abilities IN ('["orders.read"]','["products.read"]') OR abilities::jsonb @> …`, `ORDER BY created_at DESC`) — a cross-tenant read baked into Laravel, replicated not fixed.
- `RevokeMachineTokenAction` → `findById` → 404 envelope when absent, else delete → 204.
- **Audit rows are NOT written** (`Modules\Audit` ports in L) — the actions are the seam for the contract events then (deviation).

**Machine guard proven on a dev-only probe** (`GET /api/v1/auth/machine/probe`, `api.auth.machine.probe`, `@RequireAbility('orders.read')`; registered only when `NODE_ENV !== production`):
- no token / user-session token / expired / wildcard `*` → **404** `core.tenant.not_found` `{reason: invalid_machine_token}` (ResolveTenantGuard, matching Laravel);
- **inactive owner → the RAW `{"message":"Machine routes require a scoped bearer token."}` 401** (EnsureMachineToken path);
- wrong ability → **403 `{"message":"Forbidden","code":"http.403",…}`** (matches the oracle probe exactly); right ability → **200**;
- revoke → 204 then **404**; unknown id → 404.
Also **extended `AuthTokenGuard` to the `machine` audience** (Laravel wraps machine routes in `auth:sanctum` too — `Webhooks/routes/api/machine.php:16`).

**Gates:** `parity:check` **PASS 33 · DIFF 0 · SKIPPED 33 · ERROR 0** (was 32 — +1 read-only spec, no regression); `parity:schema` PASSED (2431/0); `parity:openapi-diff` **0 blockers / 427 accepted** (3 retired; 404 decorators added for create/revoke); contracts gen ×2 deterministic (`06efb108…`) + `check` green; api typecheck + lint + full `pnpm build` **4/4**.

**Spec authored:** `auth-admin-machine-tokens-revoke-not-found` (super-admin, DELETE an unknown id → `http.404` envelope).

**Oracle defect found (not replicated):** `GET /api/v1/auth/admin/machine-tokens` returns **500** on the Postgres oracle — `ListMachineTokensController`'s `whereIn('abilities', [['orders.read'],['products.read']])` binds a PHP array as a single scalar and Postgres cannot compare `varchar` to `text[]`. The port returns the intended `{data:[]}`; the list spec was dropped rather than preserving a DB-driver bug. Flagged for the owner (a real Laravel/Postgres bug the AA phase may want to fix upstream).

**Not done:** 2FA (still fails closed with a 500 — the loudest gap), OTP/activation/password-reset, Google sign-in, SSO, sessions admin, permission/role CRUD, the remaining 34 routes, RBAC CASL factories + a fail-closed route-name probe, the sweep/fixture-parity specs, and leftovers d/e/g. `google-sign-in.md` unread.

## Senior review addendum — K-completion pass 3 (2026-12-11, code @ c560a0ed, merged to main fast-forward)

Every gate claim re-run green: `parity:check` **33/0/33/0** (both actor envs set), `parity:schema` PASSED, `parity:openapi-diff` 0 blockers/427 (ops 48), typecheck + lint + build 4/4; `baxela_nest` left at the standard fixture with **zero** residual tokens (verified by SQL).

**The oracle defect was reproduced live by the reviewer:** signed into `:8085` as the seeded admin (token rows cleaned afterwards), `GET /api/v1/auth/admin/machine-tokens` → **HTTP 500** `{"message":"حدث خطأ ما","code":"http.500",…}`. The agent's diagnosis (`whereIn('abilities', [[…],[…]])` array binding vs Postgres) is consistent with `ListMachineTokensController.php`. **Owner decision required** under the §12 urgent-bugfix protocol: fix in Laravel + mirror + add the parity spec, or accept the divergence in `openapi-accepted-diffs` until AA. The port's list returns the intended `{data:[]}` (the `IN ('["orders.read"]',…)` + jsonb-contains translation of the intended semantics, un-scoped and `created_at DESC` verbatim).

**The machine-guard matrix was reproduced live on the nest side** (reviewer-minted tokens, cleaned after): right ability → 200; user-session token / no token → 404 `core.tenant.not_found {reason: invalid_machine_token}` (ResolveTenantGuard, identification-first order); wrong ability → 403 `{"message":"Forbidden","code":"http.403"}`; invalid `user_id` on create → **422** with `errors.user_id` (FormRequest `Rule::exists` parity); revoke → 204; revoked/unknown → 404. Byte-identical to the claims.

Source verification: controllers/actions/DTO ≡ `Admin/Token/*` + `MachineTokenRequest` (allow-list `orders.read`/`products.read`, `expires_days` 1..3650, tenant binding from context with `TenantContextMissing` → 500 unsafe, plaintext once, ` findById` → 404); `AuthTokenGuard` machine extension matches `machine.php:16`'s `['auth:sanctum', EnsureMachineToken, 'throttle:machine']` (the port's machine throttle remains deferred with AA); PAT entity parses `abilities` to an array (create-path shape ✓); `RequireAbility` ≡ `CheckAbilities` (`MissingAbilityException` → 403 envelope).

Fixed in review (`c560a0ed`, comment-only): "Audit module ports in phase L" → **AC** (L is User+Setting) in the actions' header comment, so no later agent hunts in the wrong phase. Nits recorded, no code change: (a) invalid-abilities 422 renders one array-level message where Laravel keys per item (`abilities.0`…) — matters only when a spec covers it; (b) `expires_at` ISO-Z vs Laravel `+00:00` (timestamps normalizer covers when a spec lands).

Merged: `main` fast-forward `d8e02546 → c560a0ed`. Verdict: **partial, as disclosed — zero behavioral defects this pass**; the machine surface is solid and the guard chain is now route-proven.
