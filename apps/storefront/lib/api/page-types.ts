import "server-only";

// E3: the store's per-type layouts (product/category page types) from
// the builder's public endpoint. Any failure or absence renders the
// coded page — the same fallback semantics as the designated home.

import { serverApiGet } from "@/lib/api/server";

/** The page types a store can lay out; mirrors the backend's catalog. */
export type PageType = "product" | "category";

export interface PageTypeLayout {
  layout: unknown;
  media: Record<string, unknown>;
}

export async function fetchPageTypeLayout(
  type: PageType,
  languageCode: string,
): Promise<PageTypeLayout | null> {
  return serverApiGet<PageTypeLayout>(
    `/builder/public/page-types/${type}/layouts/${encodeURIComponent(languageCode)}`,
  )
    .then((payload) => {
      // Absent — or cleared to zero blocks, the merchant's way back to
      // the coded page (no dedicated unset endpoint in E3).
      const blocks = (payload.layout as { blocks?: unknown[] } | null)?.blocks;
      return payload.layout === null || !Array.isArray(blocks) || blocks.length === 0
        ? null
        : payload;
    })
    .catch(() => null);
}
