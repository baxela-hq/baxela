# syntax=docker/dockerfile:1
# Production admin image: Vite build with pnpm, served as static files by
# nginx with SPA fallback. Build context is the repo root:
#   docker build -f infrastructure/docker/production/admin/Dockerfile .

######## build: pnpm install + vite build ########
# Node 22 because Vite 7 requires >=22.12 (and Node 20 is EOL).
FROM node:22-bookworm-slim AS build
WORKDIR /app

# pnpm matched to the lockfile format (lockfileVersion 9.0).
RUN corepack enable && corepack prepare pnpm@10 --activate

COPY apps/admin/package.json apps/admin/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY apps/admin ./

# Vite inlines these into the bundle at build time.
ARG VITE_API_BASE_URL
ARG VITE_STORE_FRONT_URL
ARG VITE_BUILDER_URL
ARG VITE_REVERB_APP_KEY
ARG VITE_REVERB_HOST
ARG VITE_REVERB_PORT
ARG VITE_REVERB_SCHEME
# Sentry browser SDK (empty = disabled); changing it needs a rebuild.
ARG VITE_SENTRY_DSN
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_STORE_FRONT_URL=$VITE_STORE_FRONT_URL
ENV VITE_BUILDER_URL=$VITE_BUILDER_URL
ENV VITE_REVERB_APP_KEY=$VITE_REVERB_APP_KEY
ENV VITE_REVERB_HOST=$VITE_REVERB_HOST
ENV VITE_REVERB_PORT=$VITE_REVERB_PORT
ENV VITE_REVERB_SCHEME=$VITE_REVERB_SCHEME
ENV VITE_SENTRY_DSN=$VITE_SENTRY_DSN

RUN pnpm build

######## runtime: nginx serving the SPA ########
FROM nginx:stable-bookworm AS runtime

COPY --from=build /app/dist /usr/share/nginx/html
COPY infrastructure/docker/production/admin/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
