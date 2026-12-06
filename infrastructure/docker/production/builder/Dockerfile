# syntax=docker/dockerfile:1
# Production builder image: Next.js build with pnpm, run as the standalone
# server (next.config.ts sets output: "standalone"). Build context is the
# repo root (root pnpm workspace, plan §10.2/§10.3):
#   docker build -f infrastructure/docker/production/builder/Dockerfile .

######## build: pnpm install + next build ########
FROM node:22-bookworm-slim AS build
WORKDIR /app

ENV COREPACK_HOME=/usr/local/share/corepack
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

# Root workspace manifests +.npmrc (required for installs on the owner's
# network — pnpm only reads it when present in the build workspace).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/builder/package.json ./apps/builder/package.json
COPY packages/block-kit/package.json ./packages/block-kit/package.json
COPY packages/blocks/package.json ./packages/blocks/package.json
# Prepare the pinned pnpm first (its tarball fetch is corepack's own and
# ignores .npmrc); the cache mount keeps it and the store across builds.
RUN --mount=type=cache,target=/usr/local/share/corepack corepack prepare pnpm@11.21.0 --activate
# The pnpm store cache mount reuses downloaded packages across image builds.
RUN --mount=type=cache,target=/root/.local/share/pnpm/store --mount=type=cache,target=/usr/local/share/corepack pnpm install --frozen-lockfile

# Next inlines NEXT_PUBLIC_* into the client bundle at build time, and
# next.config.ts validates the API base URL during the production build:
# a missing NEXT_PUBLIC_API_BASE_URL fails this build (plan §8.6, Q12).
# BUILDER_MEDIA_ORIGINS feeds the editor CSP img-src (build-time headers).
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_STOREFRONT_URL
ARG BUILDER_MEDIA_ORIGINS
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_STOREFRONT_URL=$NEXT_PUBLIC_STOREFRONT_URL
ENV BUILDER_MEDIA_ORIGINS=$BUILDER_MEDIA_ORIGINS

COPY apps/builder ./apps/builder
COPY packages ./packages
# Cache mounts (not just on install): without them this RUN re-fetches the
# pinned pnpm from the registry and fails on a slow network.
RUN --mount=type=cache,target=/usr/local/share/corepack --mount=type=cache,target=/root/.local/share/pnpm/store pnpm --filter builder build

######## runtime: standalone Next.js server ########
FROM node:22-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
# server.js binds to these; 0.0.0.0 so the published port works.
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

COPY --from=build --chown=node:node /app/apps/builder/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/builder/.next/static ./apps/builder/.next/static

USER node

EXPOSE 3000
CMD ["node", "apps/builder/server.js"]
