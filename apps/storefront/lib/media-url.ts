// Stored media references (multi-tenancy §6.4, phase 6). Phase 4 stores
// catalog image rows as relative keys (e.g. "catalog/products/x.jpg") instead
// of baking the installation host into the row; published variant URLs stay
// absolute. Render-time resolution:
//
//  - absolute http(s)/protocol-relative URLs (S3/CDN, completed variants)
//    pass through untouched;
//  - a storefront-rooted path ("/images/hero.jpg") resolves against the
//    request origin;
//  - a bare storage key resolves against the API origin, which serves
//    /storage/<key>. The storefront host does not proxy storage, so using
//    the API origin is what actually works in both the develop stack and the
//    production split (storefront and backend are separate origins).
//
// The rendered <img src> is browser-facing, so the PUBLIC API base is used
// even during SSR (SERVER_API_BASE_URL is an internal, unreachable host).

import { resolveOrigin } from "@/lib/site-url";

function apiOrigin(): string {
  const base =
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8085/api/v1";

  try {
    return new URL(base).origin;
  } catch {
    return "http://localhost:8085";
  }
}

function isAbsolute(url: string): boolean {
  return /^(https?:)?\/\//i.test(url);
}

/**
 * Resolve a stored media reference to an absolute, browser-loadable URL.
 * `origin` (the per-request storefront origin) only affects rooted paths;
 * bare storage keys always target the API origin.
 */
export function mediaUrl(
  url: string | null | undefined,
  origin?: string | null,
): string | undefined {
  if (!url) {
    return undefined;
  }

  if (isAbsolute(url)) {
    return url;
  }

  if (url.startsWith("/")) {
    return `${resolveOrigin(origin)}${url}`;
  }

  return `${apiOrigin()}/storage/${url.replace(/^\/+/, "")}`;
}