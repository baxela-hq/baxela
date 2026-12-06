# E2 implementation record — admin SSO + embedded editor

Branch `feat/e2-admin-integration` (from `feat/e1-home-page` tip `54d13b69`).
Implemented directly by the reviewer session overnight per the owner's
instruction. The builder editor now opens **inside the admin panel** — one
click from the pages list, no second sign-in.

## What was built

### Backend (Auth module)

- **`BuilderTicketService`** (`Support/Sso/`): one-time SSO tickets, the
  `SignInNonceService` storage contract verbatim — SHA-256-hashed Redis keys
  (the store never holds a usable ticket), atomic Lua get-and-delete consume
  (exactly one winner), fail-closed on Redis unavailability. Value binds
  `{user_id, tenant_id}`; TTL `auth.sso.ticket_ttl` (default 120 s, short by
  design — the panel mints per embed open).
- **`POST /api/v1/auth/admin/sso/builder-ticket`** (authed, permission
  `auth.admin.sso.builder-ticket`, covered by the owner wildcard): mints for
  the panel's user under its active store.
- **`POST /api/v1/auth/public/auth/sso/builder-ticket/redeem`** (public,
  throttled like sign-in): burns the ticket, then runs the **authoritative
  completion sequence** (`CompleteAuthenticationAction` — is_active re-check
  under row lock, lockout boundary, device registration, one token per
  device, sign-in events) with the fixed device name `baxela-builder-sso`
  (repeated embeds replace their own token; no accumulation). Returns the
  same `SignInResource` envelope as a password sign-in. The mint-time store
  must still be earned (active membership **or** platform super-admin — the
  `AuthorizeTenantAccess` rule), so a revoked member cannot ride an old
  ticket.
- No second factor at redeem: the ticket proves the identity the panel
  authenticated (2FA included there).
- New error codes `auth.sso.ticket_invalid` (401 — unknown/used/expired/dead
  account/revoked store, deliberately indistinguishable) and
  `auth.sso.unavailable` (503, fail-closed).

### Builder

- **`/sso?ticket=&tenant=&next=`** route: redeems the ticket, saves the
  session exactly like the sign-in flow (`saveSession`), validates the
  `?tenant=` against the response's real memberships before honoring it,
  then lands on `next`. Failures burn the ticket and offer password sign-in.
- **CSP**: `BUILDER_FRAME_ANCESTORS` env (comma-separated strict origins) →
  `frame-ancestors`; unset keeps `'none'` (§8.6 posture unchanged).
  Dev compose defaults it to the admin origin.
- **Embed mode**: `?embed=1` on the editor hides the Pages/Templates
  navigation (Preview stays — opens the builder preview).

### Admin

- **"Edit layout"** row action (six locales) → `/content/pages/:id/edit-layout?lang=…`.
- The route mints a ticket per mount and renders the builder iframe:
  `${BUILDER}/sso?ticket&tenant&next=/pages/{id}/edit?lang&embed=1`.
  Un-set `VITE_BUILDER_URL` explains itself instead of rendering a broken frame.
- "Open in Builder" (external tab) is unchanged.

## Gate evidence

| Check | Result |
|---|---|
| `composer analyse` | ✅ clean (baseline: HomePageTest Pest-pattern count 15 → 16 for the E1-b list test; nothing absorbed) |
| `pint Modules/Auth` | ✅ |
| `BuilderSsoTicketTest` SQLite / PostgreSQL | ✅ 10 passed / 10 passed (hashed storage, atomic single consume, TTL expiry, fail-closed, auth-gated mint, redeem → working token, replay burn, malformed 422, deactivated account) |
| Builder `vitest run` (full) | ✅ 51 passed (incl. new frame-ancestors parsing + policy tests) |
| Builder `tsc --noEmit` | ✅ |
| Admin `tsc -b` + eslint (feature) | ✅ / ✅ 0 errors |
| Live CSP | ✅ `frame-ancestors http://localhost:5173` served by the builder container |
| Browser E2E | ✅ pages list → "Edit layout" → iframe loads builder `/sso` → ticket redeemed → editor renders **inside the panel**: "Baxela Builder / Page 7 · en · revision 13", Preview present, Pages/Templates hidden |

## Notes for review

- **Bugs caught by the live check** (both fixed): the admin ticket call
  returned the unopened `{data}` envelope (`postRequest` returns
  `response.data` — now destructured like every other call), and phpstan
  flagged the `Auth::user()` Authenticatable/User gap plus a `collect()`
  template type in the E1-b list test.
- Browser storage partitioning (Chrome 2024+): the builder's localStorage
  inside the admin iframe is partitioned per (top-site, frame-site) — the
  embedded session persists across embeds in its own partition and does not
  touch the standalone builder's session. Safari may block storage in
  cross-site iframes entirely (documented limitation; dev target is Chrome).
- A ticket left unredeemed (embed closed before load) expires in 120 s and
  takes no cleanup with it (Redis TTL).
- Compose: `BUILDER_FRAME_ANCESTORS` defaults to `http://localhost:5173` in
  the develop stack; production sets it explicitly.
- Next per the roadmap: **E3 — commerce page types** (product/category page
  layouts through the same template system).
- **Working-tree note:** `apps/admin/src/routeTree.gen.ts` is intentionally
  left uncommitted — it regenerated with BOTH this round's `edit-layout`
  route and the parallel Carousel session's routes, whose files are not yet
  committed by that session. The tree regenerates on dev/build; committing
  the hybrid would break fresh checkouts.
