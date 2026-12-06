import type { Metadata } from "next";
import { headers } from "next/headers";
import { getFormatter, getTranslations } from "next-intl/server";
import { parseDocument, type BlockContext, type MediaMap } from "@baxela/block-kit";
import { resolveBindings } from "@baxela/block-kit/server";
import { blockRegistry } from "@baxela/blocks";
import { BlockRenderer } from "@baxela/block-kit";
import { serverApiGet } from "@/lib/api/server";
import { fetchSettings } from "@/lib/api/site";
import { resolveDisplayCurrency } from "@/lib/display-currency";
import {
  createStorefrontMoney,
  fetchBindingSource,
} from "@/lib/block-kit-host";
import { LiveBlockCapabilitiesProvider } from "@/components/live-block-capabilities";
import NotFoundContent from "@/components/not-found-content";
import type { ApiPage } from "@/lib/api/types";
import { Link } from "@/i18n/navigation";
import { canonicalOnlyLocaleUrls } from "@/lib/seo/entity-urls";
import { pageSeo } from "@/lib/seo/metadata";
import { getRequestOrigin } from "@/lib/site-url";
import type { Locale } from "@/lib/seo/urls";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/pages/[slug]">): Promise<Metadata> {
  const { slug, locale: localeParam } = await params;
  const locale = localeParam as Locale;
  const [page, origin] = await Promise.all([
    serverApiGet<ApiPage>(`/content/public/pages/${slug}`).catch(() => null),
    getRequestOrigin(),
  ]);

  // The missing-page body renders inline (HTTP 200) — keep it out of
  // the index. CMS slugs are locale-scoped and the payload carries only
  // the current one — self-canonical, no alternates (gap-B2 D1 v2).
  if (!page) {
    return { robots: { index: false, follow: false } };
  }

  return pageSeo({
    title: page.title || "Pages — Baxela Storefront",
    description: page.description,
    locale,
    localeUrls: canonicalOnlyLocaleUrls("/pages", page.slug ?? slug, locale, undefined, origin),
    origin,
  });
}

export default async function CmsPage({
  params,
}: PageProps<"/[locale]/pages/[slug]">) {
  const { slug, locale: localeParam } = await params;
  const locale = localeParam as Locale;
  const tLayout = await getTranslations("shared.layout");
  const page = await serverApiGet<ApiPage>(`/content/public/pages/${slug}`).catch(
    () => null,
  );
  // Unknown CMS slugs render the 404 body inline — notFound() itself
  // renders blank under the app/[locale] root layout.
  if (!page) {
    return <NotFoundContent />;
  }

  // Template Builder pipeline (§9.1): parse -> resolve bindings ->
  // BlockRenderer. A saved layout replaces the legacy paragraphs; a
  // missing (or now-invalid) layout keeps legacy rendering (§7.2).
  let layoutNode: React.ReactNode = null;
  if (page.layout !== null) {
    const parsed = parseDocument(page.layout);
    if (parsed.success) {
      const [currency, format, settings, requestHeaders] = await Promise.all([
        resolveDisplayCurrency(locale),
        getFormatter(),
        fetchSettings(),
        headers(),
      ]);
      const resolved = await resolveBindings({
        document: parsed.document,
        fetcher: fetchBindingSource,
        locale,
        tenantHost: requestHeaders.get("host") ?? undefined,
      });
      const money = createStorefrontMoney(currency, format);
      const storeName =
        settings?.find((setting) => setting.name === "website_title")?.value?.trim() ||
        "Baxela";
      const media: MediaMap = {};
      for (const [id, entry] of Object.entries(page.media ?? {})) {
        media[Number(id)] = entry;
      }
      const ctx: BlockContext = {
        locale,
        dir: locale === "fa" ? "rtl" : "ltr",
        isEditing: false,
        ...money,
        storeName,
        href: (path: string) => `/${locale}${path}`,
      };
      layoutNode = (
        <LiveBlockCapabilitiesProvider>
          <BlockRenderer
            document={parsed.document}
            registry={blockRegistry}
            resolved={resolved}
            media={media}
            ctx={ctx}
          />
        </LiveBlockCapabilitiesProvider>
      );
    } else {
      console.warn("[pages] saved layout failed validation; rendering legacy content", {
        slug,
        errors: parsed.errors.slice(0, 5),
      });
    }
  }

  const paragraphs = (page.content ?? "")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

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
            {page.title}
          </li>
        </ol>
      </nav>

      <section className="border-t border-border-light">
        <div className="mx-auto max-w-3xl px-6 py-16">
          <h1 className="text-3xl font-semibold text-foreground md:text-4xl rtl:normal-case rtl:tracking-normal">
            {page.title}
          </h1>
          {page.description ? (
            <p className="mt-4 text-lg text-secondary-text rtl:normal-case rtl:tracking-normal">
              {page.description}
            </p>
          ) : null}
          {layoutNode ?? (
            paragraphs.length > 0 ? (
              <div className="mt-12 space-y-6">
                {paragraphs.map((paragraph, index) => (
                  <p
                    key={index}
                    className="leading-7 text-secondary-text rtl:normal-case rtl:tracking-normal"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            ) : null
          )}
        </div>
      </section>
    </>
  );
}