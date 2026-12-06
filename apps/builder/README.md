# Baxela Builder

Template Builder editor (plan §8.4/§9.2): the Puck-based page/template
layout editor. It is a browser application — all backend calls go
cross-origin to `NEXT_PUBLIC_API_BASE_URL`; its Next server never proxies
an API call (§8.6).

## Run on the host (without Docker)

From the repo root (root pnpm workspace):

```bash
cp apps/builder/.env.example apps/builder/.env.local   # adjust ports if needed
pnpm install
pnpm --filter builder dev                              # http://localhost:3001
```

Without `.env.local` the dev server falls back to
`http://localhost:8085/api/v1` with one warning. A production build
**fails** without `NEXT_PUBLIC_API_BASE_URL` (Q12).

## Run in the dev compose stack

`docker compose up -d builder` (part of the `frontend` profile) serves
the same dev server at `${BUILDER_DEV_PORT:-3001}` with the repo root
mounted and the usual stamp-check install entrypoint.

## Environment

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Backend origin **including** `/api/v1`; required in production |
| `NEXT_PUBLIC_STOREFRONT_URL` | Storefront origin for "view on the storefront" links |
| `BUILDER_MEDIA_ORIGINS` | Comma-separated extra media origins for the CSP `img-src`; find them with `php artisan builder:media-origins` |

The backend's `CORS_ALLOWED_ORIGINS` must include this app's origin
(`http://localhost:3001` in development).
