import type { MetadataRoute } from "next";
import { api } from "@/lib/api/client";
import {
  entityUrls,
  staticUrls,
  type ContentSitemapFeed,
  type SitemapEntry,
} from "@/lib/sitemap";
import { getRequestOrigin } from "@/lib/site-url";

// Sitemaps must live at the host root — outside app/[locale]. The
// proxy matcher skips dot-paths, so /sitemap.xml never hits the i18n
// redirect. Regenerated hourly: generous next to the backend feeds'
// own cache and keeps crawler load off the API.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await getRequestOrigin();
  const options = { tenantHost: new URL(origin).host };
  // api.get (not serverApiGet): there is no request locale at the root,
  // and the feeds return every language's slug regardless. tenantHost keeps
  // the feed scoped to the storefront host (§7).
  const [products, content] = await Promise.all([
    api.get<SitemapEntry[]>("/catalog/public/sitemap", options).catch(() => null),
    api.get<ContentSitemapFeed>("/content/public/sitemap", options).catch(() => null),
  ]);

  return [
    // Static routes (backend down ⇒ the sitemap still lists these)
    ...staticUrls("", { priority: 1.0, changeFrequency: "daily" }, origin),
    ...staticUrls("/products", { priority: 0.9, changeFrequency: "daily" }, origin),
    ...staticUrls("/blog", { priority: 0.7, changeFrequency: "daily" }, origin),
    ...staticUrls("/contact", { priority: 0.5, changeFrequency: "monthly" }, origin),

    // Catalog: /[locale]/products/[slug] (categories and brands have no
    // dedicated routes — they filter /products by query params)
    ...(products ?? []).flatMap((product) =>
      entityUrls(
        product,
        (locale, slug) => `${origin}/${locale}/products/${slug}`,
        { priority: 0.8, changeFrequency: "daily" },
      ),
    ),

    // Content: /[locale]/blog/[slug], /[locale]/blog/cat/[slug],
    // /[locale]/pages/[slug]
    ...(content?.posts ?? []).flatMap((post) =>
      entityUrls(post, (locale, slug) => `${origin}/${locale}/blog/${slug}`, {
        priority: 0.6,
        changeFrequency: "weekly",
      }),
    ),
    ...(content?.post_categories ?? []).flatMap((category) =>
      entityUrls(
        category,
        (locale, slug) => `${origin}/${locale}/blog/cat/${slug}`,
        { priority: 0.4, changeFrequency: "weekly" },
      ),
    ),
    ...(content?.pages ?? []).flatMap((page) =>
      entityUrls(page, (locale, slug) => `${origin}/${locale}/pages/${slug}`, {
        priority: 0.4,
        changeFrequency: "monthly",
      }),
    ),
  ];
}
