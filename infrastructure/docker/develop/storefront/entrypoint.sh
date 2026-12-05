#!/bin/sh
set -e

# Install dependencies on first start and after lockfile changes, so the
# stack comes up with a plain `docker compose up`. The workspace root is
# /app (repo root bind-mounted in docker-compose.yml); node_modules lives
# on anonymous volumes (root + storefront) and survives restarts; the
# stamp file lives inside the root volume, away from the bind-mounted
# source.
start_dir=$PWD
cd /app
if [ ! -f node_modules/.pnpm-install-stamp ] || [ pnpm-lock.yaml -nt node_modules/.pnpm-install-stamp ]; then
    pnpm install --frozen-lockfile
    touch node_modules/.pnpm-install-stamp
fi
cd "$start_dir"

exec "$@"
