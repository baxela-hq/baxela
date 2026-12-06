import path from "node:path";
import type { NextConfig } from "next";

// Builder app (plan §10.3 Step D adds the Docker services; the config
// shape — standalone output, repo-root tracing, package transpilation —
// lands now so `pnpm --filter builder build` works from the root).
const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve(__dirname, "..", ".."),
  transpilePackages: ["@baxela/block-kit", "@baxela/blocks"],
};

export default nextConfig;
