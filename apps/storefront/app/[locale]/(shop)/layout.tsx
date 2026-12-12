import { getLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { CmsLayoutPipeline } from "@/components/cms-layout-pipeline";
import type { LiveBlockChromeData } from "@/components/live-block-capabilities";
import { fetchActiveLanguages, fetchMenu, fetchSettings } from "@/lib/api/site";
import { resolveThemeRegionLayout } from "@/lib/api/theme-layouts";
import type { ApiPage } from "@/lib/api/types";
import { resolveSiteTheme } from "@/lib/theme";
import { categoryItems, navItems } from "@/lib/menu";
import { EditBar } from "@/components/edit-bar";
import { EditModeBridge } from "@/components/edit-mode-bridge";
import { resolveEditSession } from "@/lib/api/edit-mode";
import { organizationLd, websiteLd } from "@/lib/seo/schema-org";
import { getRequestOrigin } from "@/lib/site-url";
import type { Locale } from "@/lib/seo/urls";

// Site chrome. A coded theme renders the hardcoded SiteHeader and
// SiteFooter; a block theme (theme composition) renders its header and
// footer regions from the store's builder layouts — per region, per
// language, each falling back independently: a missing region renders
// the coded chrome, an emptied one (the merchant's deliberate disable)
// renders nothing at all.
async function chromeFor(
  theme: string,
  locale: Locale,
  chromeData: LiveBlockChromeData | undefined,
): Promise<{ header: ReactNode; footer: ReactNode }> {
  const [headerLayout, footerLayout] = await Promise.all([
    resolveThemeRegionLayout(theme, "header", locale),
    resolveThemeRegionLayout(theme, "footer", locale),
  ]);

  const region = (
    layout: typeof headerLayout,
    source: string,
  ): ReactNode | undefined =>
    layout?.state === "document" ? (
      <CmsLayoutPipeline
        page={{
          layout: layout.layout as ApiPage["layout"],
          media: layout.media as ApiPage["media"],
          source,
        }}
        locale={locale}
        chrome={chromeData}
      />
    ) : layout?.state === "empty" ? null : undefined;

  return {
    header:
      region(headerLayout, `theme-layout:${theme}/header`) ?? <SiteHeader />,
    footer:
      region(footerLayout, `theme-layout:${theme}/footer`) ?? <SiteFooter />,
  };
}

export default async function ShopLayout({ children }: { children: ReactNode }) {
  // The merchant's identity — from store settings, never the platform
  // brand (gap-B2 D7). Unavailable settings degrade to the host name.
  const [settings, origin, locale, editSession] = await Promise.all([
    fetchSettings(),
    getRequestOrigin(),
    getLocale(),
    resolveEditSession(),
  ]);
  // Edit-mode responses are never shared-cacheable: shop routes are
  // ƒ (Dynamic) and ship `Cache-Control: no-cache, must-revalidate`
  // (Next computes that header after the proxy — see proxy.ts), so
  // revalidation always carries the edit cookie to the origin.
  const storeName =
    settings?.find((setting) => setting.name === "website_title")?.value?.trim() ||
    new URL(origin).hostname;

  const siteTheme = resolveSiteTheme(
    settings?.find((setting) => setting.name === "storefront_theme")?.value,
  );

  let headerFooter: { header: ReactNode; footer: ReactNode } | null = null;
  let chromeData: LiveBlockChromeData | undefined;

  if (siteTheme.type === "block") {
    // The widgets injected into the header block derive from the same
    // public data the coded header reads (both fetches are per-request
    // cached, so this dedupes with anything else on the page).
    const [languages, headerMenu] = await Promise.all([
      fetchActiveLanguages(),
      fetchMenu("header"),
    ]);
    const nav = (headerMenu?.links ?? []).filter((link) => link.title);
    chromeData = {
      links: navItems(nav),
      categories: categoryItems(nav),
      languages,
    };

    headerFooter = await chromeFor(
      siteTheme.value,
      locale as Locale,
      chromeData,
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <JsonLd
        data={[
          organizationLd({ name: storeName, url: origin, origin }),
          websiteLd({ name: storeName, url: origin, origin }),
        ]}
      />
      {editSession ? (
        <>
          <EditBar
            locale={locale as string}
            builderOrigin={process.env.NEXT_PUBLIC_BUILDER_URL ?? "http://localhost:3001"}
            themeValue={siteTheme.value}
            themeType={siteTheme.type}
          />
          <EditModeBridge
            builderOrigin={process.env.NEXT_PUBLIC_BUILDER_URL ?? "http://localhost:3001"}
          />
        </>
      ) : null}
      {headerFooter?.header ?? <SiteHeader />}
      <main className="flex-1">{children}</main>
      {headerFooter?.footer ?? <SiteFooter />}
    </div>
  );
}
