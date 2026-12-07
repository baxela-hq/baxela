import type { Metadata } from "next";
import { serverApiGet } from "@/lib/api/server";
import { fetchSettings } from "@/lib/api/site";
import { resolveThemeRegionLayout } from "@/lib/api/theme-layouts";
import type { ApiPage } from "@/lib/api/types";
import { pageSeo } from "@/lib/seo/metadata";
import { getRequestOrigin } from "@/lib/site-url";
import { resolveSiteTheme } from "@/lib/theme";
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
//
// Theme composition adds one precedence rule for block themes: a
// populated theme home layout wins over the designated page (switching
// to the theme is immediately meaningful); a MISSING theme home falls
// through to the designated page; a deliberately EMPTIED one is the
// merchant disabling the theme's composition, which also falls through
// — the home region never blanks the storefront.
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

  const [home, settings] = await Promise.all([fetchHome(), fetchSettings()]);
  const siteTheme = resolveSiteTheme(
    settings?.find((setting) => setting.name === "storefront_theme")?.value,
  );

  if (siteTheme.type === "block") {
    const themeHome = await resolveThemeRegionLayout(
      siteTheme.value,
      "home",
      locale,
    );

    if (themeHome?.state === "document") {
      return (
        <CmsLayoutPipeline
          page={{
            layout: themeHome.layout as ApiPage["layout"],
            media: themeHome.media as ApiPage["media"],
            source: `theme-layout:${siteTheme.value}/home`,
          }}
          locale={locale}
        />
      );
    }
  }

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
