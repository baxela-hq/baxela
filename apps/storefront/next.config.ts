import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
// v11 serves the build-time wrapper from a dedicated subpath export.
import { withSentryConfig } from "@sentry/nextjs/config";

const API_ORIGIN = (() => {
  try {
    return new URL(
      process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000"
    ).origin;
  } catch {
    return "http://localhost:3000";
  }
})();

// Reverb websocket origin (http in dev, https/wss behind the edge proxy).
const REVERB_SCHEME = process.env.NEXT_PUBLIC_REVERB_SCHEME ?? "https";
const REVERB_HOST = process.env.NEXT_PUBLIC_REVERB_HOST;
const REVERB_PORT = process.env.NEXT_PUBLIC_REVERB_PORT ?? "443";
const REVERB_ORIGIN = REVERB_HOST
  ? `${REVERB_SCHEME === "https" ? "wss" : "ws"}://${REVERB_HOST}${
      [80, 443].includes(Number(REVERB_PORT)) ? "" : `:${REVERB_PORT}`
    }`
  : "";

// Sentry ingest endpoint the browser SDK sends events to. Derived from the
// build-time DSN so the CSP only allows it when Sentry is actually
// configured; an unset or invalid DSN contributes nothing.
const SENTRY_INGEST_ORIGIN = (() => {
  try {
    const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    return dsn ? new URL(dsn).origin : "";
  } catch {
    return "";
  }
})();

// Google Identity Services (sign in with Google): script, iframe and
// connect targets. The origins are only allowed when the storefront is
// actually configured for the feature (client id + enabled flag), so an
// unconfigured deployment keeps the CSP untouched.
const GOOGLE_GIS_ORIGIN =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID &&
  process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED === "true"
    ? "https://accounts.google.com"
    : "";

const isProduction = process.env.NODE_ENV === "production";

// Backend-served product/category images may live on any https host, and on
// the (dev) API origin.
const imgSources = isProduction
  ? ["'self'", "data:", "https:", API_ORIGIN]
  : ["'self'", "data:", "http:", "https:"];

// React dev mode and Next dev tooling require eval(); production builds never
// use it, so 'unsafe-eval' stays dev-only.
const scriptSources = isProduction
  ? "'self' 'unsafe-inline'"
  : "'self' 'unsafe-inline' 'unsafe-eval'";

// Live-edit marshalling (Phase 3B): the builder frames this origin
// in its Live-page canvas. Framing is allowed only from the builder
// origin named by NEXT_PUBLIC_BUILDER_URL (dev default
// localhost:3001); unset in production keeps 'none'/DENY.
const BUILDER_ORIGIN =
  process.env.NEXT_PUBLIC_BUILDER_URL || (isProduction ? null : "http://localhost:3001");
const frameAncestors = BUILDER_ORIGIN ? `'self' ${BUILDER_ORIGIN}` : "'none'";

// Pragmatic first-step CSP: scripts keep 'unsafe-inline' because Next.js
// bootstraps with inline scripts unless nonce-based CSP is wired through
// middleware; tightening that is a tracked follow-up. The CSP's real value
// today is constraining connect/img/frame targets under a stolen token.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${scriptSources} ${GOOGLE_GIS_ORIGIN}`.trimEnd(),
  `style-src 'self' 'unsafe-inline'`,
  `img-src ${imgSources.join(" ")}`,
  "font-src 'self' data:",
  `connect-src 'self' ${API_ORIGIN} ${REVERB_ORIGIN} ${SENTRY_INGEST_ORIGIN} ${GOOGLE_GIS_ORIGIN}`.trimEnd(),
  // GIS renders its button/prompt inside a Google-served iframe.
  ...(GOOGLE_GIS_ORIGIN ? [`frame-src 'self' ${GOOGLE_GIS_ORIGIN}`] : []),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  `frame-ancestors ${frameAncestors}`,
  // Dev talks to the API over plain http (compose publishes :8085 without
  // TLS), so upgrade only in production.
  ...(isProduction ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // CSP frame-ancestors supersedes XFO in modern browsers; when a
  // builder origin is configured the CSP already scopes framing, so
  // XFO: DENY (which would block the builder canvas) is dropped.
  ...(BUILDER_ORIGIN ? [] : [{ key: "X-Frame-Options", value: "DENY" }]),
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // The storefront is served behind a TLS-terminating edge proxy; HSTS is
  // set here so it reaches the browser through that proxy.
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  // Trace the server into .next/standalone for the production Docker image
  // (infrastructure/docker/production/storefront/Dockerfile runs server.js).
  output: "standalone",
  // The repo root is the pnpm workspace root (plan §10.2): tracing from
  // there keeps the standalone output monorepo-shaped
  // (.next/standalone/apps/storefront/server.js).
  outputFileTracingRoot: path.resolve(__dirname, "..", ".."),
  transpilePackages: ["@baxela/block-kit", "@baxela/blocks"],

  // The root layout lives on the top-level dynamic segment app/[locale],
  // so a consistent 404 needs the routing-level app/global-not-found.tsx
  // (blank page otherwise — see Next's not-found file-convention docs).
  experimental: {
    globalNotFound: true,
  },

  // Loopback (127.0.0.1 — localhost is allowed by default) and any host on
  // the LAN subnet, so phones/other machines can load dev assets from the
  // dev server (Next blocks cross-origin dev resources by default; the dev
  // server runs in Docker, so 127.0.0.1 is foreign to it). Wildcards match
  // one dot-segment each, so this survives DHCP IP changes.
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*"],

  images: {
    // Same reach as the default (any local path), but `search` is left
    // unset so cache-busting version queries (?v=2) are allowed too —
    // the default rejects local images that carry a query string.
    localPatterns: [{ pathname: "/**" }],
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin();

// withSentryConfig wraps the next-intl-wrapped config (wrappers compose in
// either order). No auth token is configured, so nothing is uploaded during
// builds — minified stack traces stay unreadable until source-map upload is
// wired up (tracked follow-up in docs/LOGGING.md).
export default withNextIntl(
  withSentryConfig(nextConfig, {
    sourcemaps: { disable: true },
    telemetry: false,
    silent: true,
  })
);
