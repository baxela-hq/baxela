import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CmsLayoutPipeline } from "@/components/cms-layout-pipeline";
import { serverApiGet } from "@/lib/api/server";
import { resolveEditSession } from "@/lib/api/edit-mode";
import { EditLockedBadge } from "@/components/edit-locked-badge";
import { fetchSitePageLabels, fetchSitePageZone } from "@/lib/api/site-pages";
import type { ApiBrand, ApiPage, Paginated } from "@/lib/api/types";
import { Link } from "@/i18n/navigation";
import { pageSeo } from "@/lib/seo/metadata";
import { mediaUrl } from "@/lib/media-url";
import { getRequestOrigin } from "@/lib/site-url";
import type { Locale } from "@/lib/seo/urls";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/brands">): Promise<Metadata> {
  const { locale } = await params;
  const origin = await getRequestOrigin();

  return pageSeo({
    title: "Brands — Baxela Storefront",
    locale: locale as Locale,
    path: "/brands",
    origin,
  });
}

export default async function BrandsPage({
  params,
}: PageProps<"/[locale]/brands">) {
  const { locale } = await params;
  const [t, tCommon, tLayout] = await Promise.all([
    getTranslations("catalog.brands"),
    getTranslations("shared.common"),
    getTranslations("shared.layout"),
  ]);

  // Site pages: brands.list zones wrap the coded listing; its heading
  // and subtitle labels override the coded strings.
  const [topZoneDoc, bottomZoneDoc, labels] = await Promise.all([
    fetchSitePageZone("brands.list", "top", locale as string),
    fetchSitePageZone("brands.list", "bottom", locale as string),
    fetchSitePageLabels("brands.list", locale as string),
  ]);
  const topZone =
    topZoneDoc.state === "document" ? (
      <CmsLayoutPipeline
        page={{
          layout: topZoneDoc.layout as ApiPage["layout"],
          media: topZoneDoc.media as ApiPage["media"],
          source: "site-page:brands.list:top",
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
          source: "site-page:brands.list:bottom",
        }}
        locale={locale as Locale}
      />
    ) : null;

  const brandsPage = await serverApiGet<Paginated<ApiBrand>>(
    "/catalog/public/brands?per_page=100",
  ).catch(() => null);
  const editing = (await resolveEditSession()) !== null;
  const wrappedTopZone =
    editing && topZone ? <div data-edit-page-type="brands.list:top">{topZone}</div> : topZone;
  const wrappedBottomZone =
    editing && bottomZone ? (
      <div data-edit-page-type="brands.list:bottom">{bottomZone}</div>
    ) : bottomZone;

  const brands = brandsPage?.data ?? [];

  return (
    <>
      <nav
        aria-label={tLayout("breadcrumb.labels.navigation")}
        className="border-b border-border-light bg-muted"
      >
        <ol className="mx-auto flex max-w-7xl items-center gap-2 px-6 py-4 text-sm text-secondary-text">
          <li>
            <Link
              href="/"
              className="transition-colors hover:text-accent rtl:normal-case rtl:tracking-normal"
            >
              {tLayout("breadcrumb.links.home")}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="font-medium text-foreground rtl:normal-case rtl:tracking-normal">
            {t("texts.title")}
          </li>
        </ol>
      </nav>

      {wrappedTopZone}

      <section className="mx-auto max-w-7xl px-6 py-12">
        {editing ? <EditLockedBadge /> : null}
        <h1
          {...(editing ? { "data-edit-label": "brands.list:heading" } : {})}
          className="text-3xl font-bold text-foreground rtl:normal-case rtl:tracking-normal"
        >
          {labels.heading ?? t("texts.title")}
        </h1>
        <p
          {...(editing ? { "data-edit-label": "brands.list:subtitle" } : {})}
          className="mt-2 text-sm text-secondary-text rtl:normal-case rtl:tracking-normal"
        >
          {labels.subtitle ?? t("texts.subtitle")}
        </p>

        {brandsPage === null ? (
          <p
            role="alert"
            className="mt-8 text-base text-secondary-text rtl:normal-case rtl:tracking-normal"
          >
            {tCommon("messages.error.general")}
          </p>
        ) : brands.length > 0 ? (
          <ul className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
            {brands.map((brand) => (
              <li key={brand.id}>
                <Link
                  href={`/brands/${encodeURIComponent(brand.slug ?? brand.id)}`}
                  className="group flex h-full flex-col items-center gap-4 rounded-default border border-border p-6 text-center transition-colors hover:border-accent hover:bg-muted"
                >
                  {brand.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={mediaUrl(brand.image_url)}
                      alt={brand.title ?? ""}
                      className="h-16 w-auto max-w-full object-contain"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-xl font-semibold text-secondary-text"
                    >
                      {brand.title?.charAt(0).toUpperCase() ?? "?"}
                    </span>
                  )}
                  <span className="text-sm font-medium text-foreground rtl:normal-case rtl:tracking-normal">
                    {brand.title}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-8 text-base text-secondary-text rtl:normal-case rtl:tracking-normal">
            {t("texts.empty")}
          </p>
        )}
      </section>

      {wrappedBottomZone}
    </>
  );
}
