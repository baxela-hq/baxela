import path from "node:path";
import type { NextConfig } from "next";
import {
  buildContentSecurityPolicy,
  parseFrameAncestors,
  parseMediaOrigins,
  resolveApiBaseUrl,
  resolveStorefrontOrigin,
} from "./src/api/base-url";

// Builder API origin (plan §8.6): validated here at build time, so a
// missing or malformed NEXT_PUBLIC_API_BASE_URL fails a production
// build (Q12) and can never reach a running container. The throw is
// scoped to the build phase: `next start` re-evaluates this file, and
// the headers below are baked into the build output, so a built
// standalone server must not crash on a runtime environment that
// differs from build time. In development an absent variable falls
// back to the compose origin with one warning. (NEXT_PHASE is unset
// in some config-runner contexts — Docker builds and `next start`
// both load the config without it — so production NODE_ENV plus a
// non-"start" CLI command is the build signal; the standalone
// server.js carries an explicit server phase and never throws.)
const phase = process.env.NEXT_PHASE;
const cliCommand = process.argv[2];
const isProductionBuild =
  phase === "phase-production-build" ||
  (phase === undefined &&
    cliCommand !== "start" &&
    process.env.NODE_ENV === "production");
const apiBaseUrl = resolveApiBaseUrl(
  process.env.NEXT_PUBLIC_API_BASE_URL,
  isProductionBuild ? "production" : "development",
);
const storefrontOrigin = resolveStorefrontOrigin(process.env.NEXT_PUBLIC_STOREFRONT_URL);
const mediaOrigins = parseMediaOrigins(process.env.BUILDER_MEDIA_ORIGINS);

// E2: the admin panel origin(s) allowed to embed this app (empty keeps
// frame-ancestors 'none').
const frameAncestors = parseFrameAncestors(process.env.BUILDER_FRAME_ANCESTORS);

const contentSecurityPolicy = buildContentSecurityPolicy({
  apiOrigin: apiBaseUrl.origin,
  storefrontOrigin: storefrontOrigin?.origin ?? null,
  mediaOrigins: mediaOrigins.map((origin) => origin.origin),
  frameAncestors,
  unsafeEval: !isProductionBuild && process.env.NODE_ENV !== "production",
});

// Builder app (plan §10.3 Step D adds the Docker services; the config
// shape — standalone output, repo-root tracing, package transpilation —
// lands now so `pnpm --filter builder build` works from the root).
const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve(__dirname, "..", ".."),
  transpilePackages: ["@baxela/block-kit", "@baxela/blocks"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Content-Security-Policy", value: contentSecurityPolicy }],
      },
      {
        // Preview of a saved layout (§8.5): never cached shared.
        source: "/pages/:id/preview",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default nextConfig;
