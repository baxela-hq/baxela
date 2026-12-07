import "server-only";

// Theme composition: a block theme's region layouts from the builder's
// public endpoint. The resolution chain is the review-approved one:
//
//   requested locale → the store's configured default language → coded
//
// `state` drives everything — never infer intent from a null layout:
//   "document" renders; "empty" is the merchant's deliberate disable of
//   the region and NEVER inherits another language; "missing" (or a
//   failed fetch) walks the chain and ends at the coded fallback. Each
//   region resolves independently — a failed footer leaves the header
//   untouched. Fetches are live (Next 16 uncached default) and deduped
//   per request; the tenant travels in X-Tenant-Host from serverApiGet.

import { cache } from "react";
import { serverApiGet } from "@/lib/api/server";
import { fetchActiveLanguages } from "@/lib/api/site";

export type ThemeRegion = "header" | "footer" | "home";

export type ThemeLayoutState = "document" | "empty" | "missing";

export interface ThemeRegionLayout {
  state: ThemeLayoutState;
  layout: unknown;
  media: Record<string, unknown>;
}

interface ApiThemeLayout {
  revision: number;
  state: ThemeLayoutState;
  layout: unknown;
  media?: Record<string, unknown> | null;
}

const fetchRegion = cache(
  async (theme: string, region: ThemeRegion, locale: string): Promise<ThemeRegionLayout | null> =>
    serverApiGet<ApiThemeLayout>(
      `/builder/public/themes/${theme}/layouts/${region}/${encodeURIComponent(locale)}`,
    )
      .then((payload) => ({
        state: payload.state,
        layout: payload.layout,
        media: payload.media ?? {},
      }))
      .catch(() => null),
);

const defaultLocale = cache(async (): Promise<string | null> => {
  const languages = await fetchActiveLanguages();
  return languages.find((language) => language.is_default)?.code ?? null;
});

/**
 * Resolve a theme region for a locale through the fallback chain. The
 * result carries the state so callers can distinguish "render this"
 * (document), "render nothing" (empty) and "coded fallback" (null).
 */
export async function resolveThemeRegionLayout(
  theme: string,
  region: ThemeRegion,
  locale: string,
): Promise<ThemeRegionLayout | null> {
  const requested = await fetchRegion(theme, region, locale);
  if (requested?.state === "document" || requested?.state === "empty") {
    return requested;
  }

  // Missing here, or the fetch failed: one attempt at the store's
  // default language — the initializer's seeded locale.
  const fallbackLocale = await defaultLocale();
  if (fallbackLocale !== null && fallbackLocale !== locale) {
    const fallback = await fetchRegion(theme, region, fallbackLocale);
    if (fallback?.state === "document" || fallback?.state === "empty") {
      return fallback;
    }
  }

  return null;
}
