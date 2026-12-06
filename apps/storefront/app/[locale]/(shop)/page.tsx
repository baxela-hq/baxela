import type { Metadata } from "next";
import { serverApiGet } from "@/lib/api/server";
import { fetchSettings } from "@/lib/api/site";
import type { ApiPage } from "@/lib/api/types";
import { pageSeo } from "@/lib/seo/metadata";
import { getRequestOrigin } from "@/lib/site-url";
import type { Locale } from "@/lib/seo/urls";
import CodedHomepage from "@/components/home-coded";
import {
  CmsLayoutPipeline,
  LegacyParagraphs,
} from "@/components/cms-layout-pipeline";

// E1: the home page is the store's designated CMS page when one
// exists — served through the same layout pipeline as every other
// page — and the coded marketing homepage renders otherwise (§7.2
// fallback semantics: the merchant never loses the storefront when
// nothing is designated).
async function fetchHome(): Promise<ApiPage | null> {
  return serverApiGet<ApiPage>("/content/public/home").catch(() => null);
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const [home, settings, origin] = await Promise.all([
    fetchHome(),
    fetchSettings(),
    getRequestOrigin(),
  ]);
  const setting = (name: string) =>
    settings?.find((row) => row.name === name)?.value?.trim() || null;

  return pageSeo({
    title: home?.title || setting("website_title") || "Baxela Storefront",
    description: home?.description ?? setting("website_description"),
    locale: locale as Locale,
    path: "/",
    origin,
  });
}

export default async function HomePage({
  params,
}: PageProps<"/[locale]">) {
  const { locale: localeParam } = await params;
  const locale = localeParam as Locale;
  const home = await fetchHome();

  // The merchant's designated home: the layout renders full-width (its
  // blocks own their container widths, like the coded homepage's
  // sections); a designated page with no saved layout yet falls back
  // to its legacy `content` paragraphs, and a fully empty one renders
  // nothing — the merchant's explicit choice, visible as the Homepage
  // badge in the admin panel.
  if (home !== null) {
    return (
      <>
        <CmsLayoutPipeline page={home} locale={locale} />
        <LegacyParagraphs page={home} />
      </>
    );
  }

  return <CodedHomepage />;
}
