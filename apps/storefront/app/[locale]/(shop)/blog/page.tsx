import type { Metadata } from "next";
import BlogListing from "@/components/blog/blog-listing";
import { CmsLayoutPipeline } from "@/components/cms-layout-pipeline";
import { resolveEditSession } from "@/lib/api/edit-mode";
import { fetchSitePageLabels, fetchSitePageZone } from "@/lib/api/site-pages";
import type { ApiPage } from "@/lib/api/types";
import { pageSeo } from "@/lib/seo/metadata";
import { getRequestOrigin } from "@/lib/site-url";
import type { Locale } from "@/lib/seo/urls";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/blog">): Promise<Metadata> {
  const { locale } = await params;
  const origin = await getRequestOrigin();

  return pageSeo({
    title: "Blog — Baxela Storefront",
    locale: locale as Locale,
    path: "/blog",
    origin,
  });
}

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export default async function BlogPage({
  params,
  searchParams,
}: PageProps<"/[locale]/blog">) {
  const { locale } = await params;
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(firstParam(sp.page) || "1", 10) || 1);

  // Site pages: blog.list zones wrap the coded listing; its heading
  // and subtitle labels override the coded strings.
  const [topZoneDoc, bottomZoneDoc, labels] = await Promise.all([
    fetchSitePageZone("blog.list", "top", locale as string),
    fetchSitePageZone("blog.list", "bottom", locale as string),
    fetchSitePageLabels("blog.list", locale as string),
  ]);
  const topZone =
    topZoneDoc.state === "document" ? (
      <CmsLayoutPipeline
        page={{
          layout: topZoneDoc.layout as ApiPage["layout"],
          media: topZoneDoc.media as ApiPage["media"],
          source: "site-page:blog.list:top",
        }}
        locale={locale as Locale}
      />
    ) : null;
  const bottomZone =
    bottomZoneDoc.state === "document" ? (
      <CmsLayoutPipeline
        page={{
          layout: bottomZoneDoc.layout as ApiPage["layout"],
          media: bottomZoneDoc.media as ApiPage["media"],
          source: "site-page:blog.list:bottom",
        }}
        locale={locale as Locale}
      />
    ) : null;

  const editing = (await resolveEditSession()) !== null;

  return (
    <BlogListing
      page={page}
      labels={labels}
      topZone={topZone}
      bottomZone={bottomZone}
      editing={editing}
    />
  );
}
