// Storefront origin resolution. Multi-tenancy (§7) serves one deployment on
// many hosts, so the origin is per-request: the visitor's Host on the server,
// location.origin in the browser. Env vars remain the last-resort fallback
// (build-time metadata, scripts, or contexts with no request).

const FALLBACK_ORIGIN = (
  process.env.SITE_URL ??
  process.env.NEXT_PUBLIC_SITE_URL ??
  "http://localhost:3000"
).replace(/\/+$/, "");

function normalizeOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  const candidate = /^[a-z]+:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function resolveOrigin(hostOrOrigin?: string | null): string {
  return normalizeOrigin(hostOrOrigin) ?? FALLBACK_ORIGIN;
}

export function getClientOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return FALLBACK_ORIGIN;
}

export async function getRequestOrigin(): Promise<string> {
  if (typeof window !== "undefined") {
    return getClientOrigin();
  }

  try {
    const { headers } = await import("next/headers");
    const requestHeaders = await headers();
    // Host contract (§7): the storefront host is the visitor's Host; never
    // trust X-Forwarded-Host for tenant identity/origin resolution.
    const host = requestHeaders.get("host");
    const proto =
      requestHeaders.get("x-forwarded-proto") ??
      (host?.includes("localhost") || host?.startsWith("127.0.0.1") ? "http" : "https");
    if (host) {
      return resolveOrigin(`${proto}://${host}`);
    }
  } catch {
    // Outside a request (build/worker) — fall back to env.
  }

  return FALLBACK_ORIGIN;
}

// Backward-compatible constant for modules that still import it; prefer
// getRequestOrigin()/resolveOrigin() in request-aware code.
export const SITE_URL = FALLBACK_ORIGIN;
