import "server-only";

// Site pages: the semi-editable catalog pages (products/blog/brands
// listings and details) layer top/bottom zone layouts and label
// overrides over their coded content. Zones and labels are page-type
// documents in the builder backend — theme-independent, like the
// product/category page types — resolved through the same fallback
// chain as theme regions:
//
//   requested locale → the store's configured default language → coded
//
// `state` drives everything: "document" renders, "empty" (a saved
// zero-block document) NEVER inherits another language, and "missing"
// (or a failed fetch) walks the chain and ends at the coded page.

import { cache } from "react";
import { serverApiGet } from "@/lib/api/server";
import { fetchActiveLanguages } from "@/lib/api/site";

export type SitePageZone = "top" | "bottom";

export type SitePageDocumentState = "document" | "empty" | "missing";

export interface SitePageDocument {
  state: SitePageDocumentState;
  layout: unknown;
  media: Record<string, unknown>;
}

/** Label overrides keyed by the catalog's declared label names. */
export type SitePageLabels = Record<string, string>;

interface ApiPageTypeLayout {
  revision: number;
  state: SitePageDocumentState;
  layout: unknown;
  media?: Record<string, unknown> | null;
}

const fetchPageType = cache(
  async (pageType: string, locale: string): Promise<SitePageDocument | null> =>
    serverApiGet<ApiPageTypeLayout>(
      `/builder/public/page-types/${pageType}/layouts/${encodeURIComponent(locale)}`,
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
 * Resolve one site-page document (`{key}:{zone}` or `{key}:labels`)
 * through the fallback chain. Always answers — callers render the
 * coded page when the state is not "document".
 */
export async function resolveSitePageDocument(
  pageType: string,
  locale: string,
): Promise<SitePageDocument> {
  const requested = await fetchPageType(pageType, locale);
  if (requested?.state === "document" || requested?.state === "empty") {
    return requested;
  }

  const fallbackLocale = await defaultLocale();
  if (fallbackLocale !== null && fallbackLocale !== locale) {
    const fallback = await fetchPageType(pageType, fallbackLocale);
    if (fallback?.state === "document" || fallback?.state === "empty") {
      return fallback;
    }
  }

  return { state: "missing", layout: null, media: {} };
}

/** A zone document for a semi-editable page, rendered around the coded content. */
export function fetchSitePageZone(
  key: string,
  zone: SitePageZone,
  locale: string,
): Promise<SitePageDocument> {
  return resolveSitePageDocument(`${key}:${zone}`, locale);
}

/**
 * The label overrides of a semi-editable page: the props of its single
 * page-labels block, or {} when no labels document exists. Empty or
 * whitespace-only values count as unset — the coded strings win.
 */
export async function fetchSitePageLabels(
  key: string,
  locale: string,
): Promise<SitePageLabels> {
  const document = await resolveSitePageDocument(`${key}:labels`, locale);
  if (document.state !== "document") return {};

  const blocks = (document.layout as { blocks?: unknown[] } | null)?.blocks;
  if (!Array.isArray(blocks)) return {};

  const block = blocks.find(
    (entry): entry is { type: string; props: Record<string, unknown> } =>
      typeof entry === "object" &&
      entry !== null &&
      (entry as { type?: unknown }).type === "page-labels",
  );
  if (!block) return {};

  const labels: SitePageLabels = {};
  for (const [name, value] of Object.entries(block.props ?? {})) {
    if (typeof value === "string" && value.trim() !== "") {
      labels[name] = value;
    }
  }
  return labels;
}
