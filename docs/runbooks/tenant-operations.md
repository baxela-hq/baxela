# Tenant Operations Runbook

Operator procedures for multi-tenancy (`docs/plans/multi-tenancy.md`, Phases 1–8).
The platform is multi-tenant by default: one deployment serves many stores by host.
These are the knobs a running deployment actually touches.

## Host contract (§7)

- Public/user traffic carries the storefront host as `X-Tenant-Host`, or arrives on the
  store's own domain as `Host`. Admin requests select a store with `X-Tenant-Id`
  (membership-enforced server-side). `X-Forwarded-Host` is never trusted.
- `TENANCY_FALLBACK_HOSTS` (production: **empty**) maps fallback/loopback hosts to the
  default store. Empty means an unknown host gets the 404 envelope
  (`core.tenant.not_found`), never the default store.
- `TENANCY_CENTRAL_HOSTS` names API hosts that are not a store (a host-less/central admin
  API). Empty in dev; set only where the admin API is served without a store host.

## Provisioning & deploy

- Production **must** seed the default tenant; the platform fails closed without it:

  ```bash
  php artisan db:seed --class='Modules\Tenant\Database\Seeders\TenantDatabaseSeeder'
  ```

  It creates the default store + loopback domains and grants the platform super-admins
  owner memberships.
- `StorefrontHostsSeeder` (`store-a`/`a.localhost`, `store-b`/`b.localhost`) is
  development/demo only — never run it in production.
- Self-serve onboarding: an authenticated global user creates a store via
  `POST /api/v1/onboarding/tenants` (the tenant-neutral `onboarding` audience; no
  `X-Tenant-Id`). Knobs: `TENANCY_MAX_TENANTS_PER_USER` (default 3),
  `TENANCY_SUBDOMAIN_BASE` (default `localhost`; production: your base domain). The slug
  becomes `<slug>.<base>` and must be unique.

## Suspension & deletion

- **Suspend** (`POST /api/v1/tenant/admin/tenants/{id}/suspend`, super-admin platform
  operation): storefront public/user requests return 403 (`core.tenant.suspended`); staff
  are denied; the platform super-admin retains access, including reactivation.
- **Delete** (`DELETE /api/v1/tenant/admin/tenants/{id}`) is a soft delete by default — the
  storefront closes like suspension and domains stop resolving. Permanent deletion is a
  super-admin central operation with a mandatory reason and retention window (§9.7); there
  is no automatic hard delete.

## Domain lifecycle (§9.7)

1. **Attach** — `POST /api/v1/tenant/admin/tenants/{id}/domains` (`{domain, is_primary}`).
   The row is `pending` and resolves nothing.
2. **Challenge** — `POST .../domains/{domainId}/challenge` returns a 32-byte token **once**
   (stored hashed) and a TTL (`TENANCY_DOMAIN_VERIFICATION_TTL`, default 48h). Serve it at
   `https://{domain}/.well-known/baxela-verification.txt`.
3. **Verify** — `POST .../domains/{domainId}/verify`. HTTPS-first fetch, resolved once and
   pinned to the validated public IP (private/loopback/reserved and IPv4-mapped IPv6 are
   rejected; no redirects; constant-time token compare). An expired or mismatched token
   returns `tenant.domain.verification_failed|expired` and the domain **stays pending**.
4. **Release** — `DELETE .../domains/{domainId}` marks the domain `released` and starts the
   cooling-off window (`TENANCY_DOMAIN_COOLING_OFF_DAYS`, default 7), during which no other
   store may attach it.

DNS-rebinding protections are automatic. The operator contract is only: serve the token at
the well-known URL over HTTPS. A domain is attachable to at most one store, and a store has
at most one primary domain.

## Permission hygiene (Phase 7 deviation 7)

`auth:sync-permissions` creates missing permission rows but **does not prune**. An
installation that ran it on a tree older than Phase 7 may still hold stale
`core.admin.extensions.*` rows. Those routes are reserved for the platform super-admin
(row 62) and must be removed:

```sql
-- list what remains
SELECT id, name FROM auth_permissions WHERE name LIKE 'core.admin.extensions.%';

-- remove role/model links first, then the rows
DELETE FROM auth_role_has_permissions
 WHERE permission_id IN (SELECT id FROM auth_permissions WHERE name LIKE 'core.admin.extensions.%');
DELETE FROM auth_model_has_permissions
 WHERE permission_id IN (SELECT id FROM auth_permissions WHERE name LIKE 'core.admin.extensions.%');
DELETE FROM auth_permissions WHERE name LIKE 'core.admin.extensions.%';
```

A read-only check:

```bash
php artisan tinker --execute="dump(\DB::table('auth_permissions')->where('name','like','core.admin.extensions.%')->count());"
```

Expect `0` after the deploy.

## Rate-limit tuning

Public/user limiters are tenant-aware: keys are prefixed with the tenant (`t{id}:`) and the
client IP/token, so one store's traffic cannot exhaust another's quota. Per-module knobs:

- `CONTACT_SUBMIT_RATE_LIMIT`, `CONTACT_SUBSCRIBE_RATE_LIMIT`
- `CART_PUBLIC_RATE_LIMIT`
- `AUTH_SIGN_IN_RATE_LIMIT`, `AUTH_SIGN_UP_RATE_LIMIT`, `AUTH_OTP_REQUEST_RATE_LIMIT`,
  `AUTH_OTP_VERIFY_RATE_LIMIT`
- `PAYMENT_WEBHOOK_RATE_LIMIT` — webhooks key on the tenant slug + driver

Tune per store when one store's legitimate peak is higher; the limiter keeps the blast
radius inside that store.

## Search reindex

Search documents carry `tenant_id`; queries are filtered by the request store and fail
closed without one. `catalog:reindex` is scheduled nightly at 03:00 (`withoutOverlapping`)
and scans every store centrally. After a Meilisearch outage or a generation cutover, run it
once manually:

```bash
php artisan catalog:reindex
```

`catalog:search:install` / `catalog:search:cleanup` are the first-time and cleanup
companions.

## Dev `*.localhost`

- Browsers resolve `*.localhost` to loopback automatically — no `/etc/hosts` needed.
- The storefront dev container serves any Host: `http://a.localhost:3000` and
  `http://b.localhost:3000` (the Next.js server uses the request Host for tenant identity
  and origin).
- The API is reached at `localhost:8085`; nginx passes `Host` through unchanged.
- For API-side host tests use `curl --resolve`:

  ```bash
  curl --resolve a.localhost:8085:127.0.0.1 \
    -H 'X-Tenant-Host: a.localhost' \
    http://a.localhost:8085/api/v1/catalog/public/products
  ```

- `StorefrontHostsSeeder` seeds `a.localhost` / `b.localhost` (dev only); the default store
  owns `localhost` / `127.0.0.1`.

## Deploy checklist

1. Bring the stack up and confirm `/up`.
2. Seed the default tenant (`TenantDatabaseSeeder`).
3. Run `php artisan auth:sync-permissions`.
4. Prune stale `core.admin.extensions.*` permission rows (above); expect zero.
5. Set `TENANCY_FALLBACK_HOSTS=` (empty) in production; set `TENANCY_CENTRAL_HOSTS` only for
   a host-less admin API.
6. Run the security gate on both planes — `sh scripts/test.sh` and
   `php scripts/test-pg.php 4` (never `pest --parallel` on one shared pgsql database).
7. Smoke the default-host storefront and admin sign-in; if the deploy changes domain
   behavior, attach + verify a test domain.