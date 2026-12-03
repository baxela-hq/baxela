// Locale-aware URL construction for the SEO layer (gap-B2, D1/D8).
// Request-aware where an origin is available: multi-tenancy serves one
// deployment on many hosts, so callers pass the resolved per-request origin.

import { routing } from "@/i18n/routing";
import { getClientOrigin, getRequestOrigin, resolveOrigin } from "@/lib/site-url";

export type Locale = (typeof routing.locales)[number];

export const DEFAULT_LOCALE = routing.defaultLocale as Locale;

export const LOCALES = routing.locales as readonly Locale[];

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/**
 * The absolute URL of `path` in `locale`. `localePrefix: "always"` means
 * every locale lives under its own prefix; the root path stays prefix-only
 * (`/en`, not `/en/`).
 */
export function absoluteUrl(path: string, locale: Locale, origin?: string | null): string {
  const suffix = path === "/" ? "" : path;
  return `${resolveOrigin(origin)}/${locale}${suffix}`;
}

/** The storefront origin (absolute, no trailing slash). */
export async function siteUrl(origin?: string | null): Promise<string> {
  if (origin) return resolveOrigin(origin);
  if (typeof window !== "undefined") return getClientOrigin();
  return getRequestOrigin();
}

/** Synchronous origin for client-only / already-resolved contexts. */
export function siteUrlSync(origin?: string | null): string {
  if (origin) return resolveOrigin(origin);
  if (typeof window !== "undefined") return getClientOrigin();
  return resolveOrigin();
}

/** Make a media/API URL absolute against the storefront origin. */
export function absoluteAssetUrl(
  url: string | null | undefined,
  origin?: string | null,
): string | undefined {
  if (!url) {
    return undefined;
  }
  if (/^https?:\/\//.test(url)) {
    return url;
  }
  return `${resolveOrigin(origin)}${url.startsWith("/") ? "" : "/"}${url}`;
}
