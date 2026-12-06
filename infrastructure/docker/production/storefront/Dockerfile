# syntax=docker/dockerfile:1
# Production storefront image: Next.js build with pnpm, run as the standalone
# server (next.config.ts sets output: "standalone"). Build context is the
# repo root (root pnpm workspace, plan §10.2):
#   docker build -f infrastructure/docker/production/storefront/Dockerfile .

######## build: pnpm install + next build ########
FROM node:22-bookworm-slim AS build
WORKDIR /app

ENV COREPACK_HOME=/usr/local/share/corepack
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

# Root workspace manifests +.npmrc (required for installs on the owner's
# network — pnpm only reads it when present in the build workspace).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/storefront/package.json ./apps/storefront/package.json
COPY packages/block-kit/package.json ./packages/block-kit/package.json
COPY packages/blocks/package.json ./packages/blocks/package.json
# Prepare the pinned pnpm first (its tarball fetch is corepack's own and
# ignores .npmrc); the cache mount keeps it and the store across builds.
RUN --mount=type=cache,target=/usr/local/share/corepack corepack prepare pnpm@11.21.0 --activate
# The pnpm store cache mount reuses downloaded packages across image builds.
RUN --mount=type=cache,target=/root/.local/share/pnpm/store --mount=type=cache,target=/usr/local/share/corepack pnpm install --frozen-lockfile

# Next inlines NEXT_PUBLIC_* into the client bundle at build time. The
# Sentry DSN also feeds the CSP connect-src derivation in next.config.ts.
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_REVERB_APP_KEY
ARG NEXT_PUBLIC_REVERB_HOST
ARG NEXT_PUBLIC_REVERB_PORT
ARG NEXT_PUBLIC_REVERB_SCHEME
ARG NEXT_PUBLIC_SENTRY_DSN
# Google sign-in; the flag and client ID also gate the CSP's GIS origins.
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ARG NEXT_PUBLIC_AUTH_GOOGLE_ENABLED
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_REVERB_APP_KEY=$NEXT_PUBLIC_REVERB_APP_KEY
ENV NEXT_PUBLIC_REVERB_HOST=$NEXT_PUBLIC_REVERB_HOST
ENV NEXT_PUBLIC_REVERB_PORT=$NEXT_PUBLIC_REVERB_PORT
ENV NEXT_PUBLIC_REVERB_SCHEME=$NEXT_PUBLIC_REVERB_SCHEME
ENV NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN
ENV NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID
ENV NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=$NEXT_PUBLIC_AUTH_GOOGLE_ENABLED

COPY apps/storefront ./apps/storefront
COPY packages ./packages
# Cache mounts (not just on install): without them this RUN re-fetches the
# pinned pnpm from the registry and fails on a slow network.
RUN --mount=type=cache,target=/usr/local/share/corepack --mount=type=cache,target=/root/.local/share/pnpm/store pnpm --filter storefront build

######## runtime: standalone Next.js server ########
FROM node:22-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
# server.js binds to these; 0.0.0.0 so the published port works.
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

COPY --from=build --chown=node:node /app/apps/storefront/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/storefront/.next/static ./apps/storefront/.next/static
COPY --from=build --chown=node:node /app/apps/storefront/public ./apps/storefront/public

USER node

EXPOSE 3000
CMD ["node", "apps/storefront/server.js"]
