import type { Metadata } from "next";
import NotFoundContent from "@/components/not-found-content";
import BrandProducts from "@/components/brand-products";
import { CmsLayoutPipeline } from "@/components/cms-layout-pipeline";
import { serverApiGet } from "@/lib/api/server";
import { resolveEditSession } from "@/lib/api/edit-mode";
import { fetchSitePageLabels, fetchSitePageZone } from "@/lib/api/site-pages";
import type { ApiBrand, ApiPage } from "@/lib/api/types";
import { canonicalOnlyLocaleUrls } from "@/lib/seo/entity-urls";
import { pageSeo } from "@/lib/seo/metadata";
import { getRequestOrigin } from "@/lib/site-url";
import type { Locale } from "@/lib/seo/urls";

function fetchBrand(slug: string) {
  return serverApiGet<ApiBrand>(
    `/catalog/public/brands/${encodeURIComponent(slug)}`,
  ).catch(() => null);
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/brands/[slug]">): Promise<Metadata> {
  const { slug, locale: localeParam } = await params;
  const locale = localeParam as Locale;
  const [brand, origin] = await Promise.all([fetchBrand(slug), getRequestOrigin()]);

  // The missing-brand body renders inline (HTTP 200) — keep it out of
  // the index. Brand slugs are locale-scoped and the payload carries only
  // the current one — self-canonical, no alternates (gap-B2 D1 v2).
  if (!brand) {
    return { robots: { index: false, follow: false } };
  }

  return pageSeo({
    title: brand.title ? `${brand.title} — Baxela Storefront` : "Brands — Baxela Storefront",
    locale,
    localeUrls: canonicalOnlyLocaleUrls("/brands", brand.slug ?? slug, locale, undefined, origin),
    origin,
  });
}

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export default async function BrandPage({
  params,
  searchParams,
}: PageProps<"/[locale]/brands/[slug]">) {
  const [{ slug, locale: localeParam }, sp] = await Promise.all([params, searchParams]);
  const locale = localeParam as Locale;
  const page = Math.max(1, Number.parseInt(firstParam(sp.page) || "1", 10) || 1);

  // Unknown brand slugs 404 at the API; notFound() itself renders blank
  // here, so the 404 body is rendered inline instead.
  const brand = await fetchBrand(slug);
  if (!brand || !brand.slug) {
    return <NotFoundContent />;
  }

  // Site pages: brands.detail zones wrap the coded listing; its
  // heading label (with a {brand} placeholder) overrides the coded
  // "Products by {brand}" string.
  const [topZoneDoc, bottomZoneDoc, labels] = await Promise.all([
    fetchSitePageZone("brands.detail", "top", locale as string),
    fetchSitePageZone("brands.detail", "bottom", locale as string),
    fetchSitePageLabels("brands.detail", locale as string),
  ]);
  const topZone =
    topZoneDoc.state === "document" ? (
      <CmsLayoutPipeline
        page={{
          layout: topZoneDoc.layout as ApiPage["layout"],
          media: topZoneDoc.media as ApiPage["media"],
          source: "site-page:brands.detail:top",
        }}
        locale={locale}
      />
    ) : null;
  const bottomZone =
    bottomZoneDoc.state === "document" ? (
      <CmsLayoutPipeline
        page={{
          layout: bottomZoneDoc.layout as ApiPage["layout"],
          media: bottomZoneDoc.media as ApiPage["media"],
          source: "site-page:brands.detail:bottom",
        }}
        locale={locale}
      />
    ) : null;

  const editing = (await resolveEditSession()) !== null;

  return (
    <BrandProducts
      brand={brand}
      page={page}
      labels={labels}
      topZone={topZone}
      bottomZone={bottomZone}
      editing={editing}
    />
  );
}
