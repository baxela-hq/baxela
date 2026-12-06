// The shared CMS layout pipeline (plan §9.1): parse the saved
// document → resolve its bindings → BlockRenderer, with the money
// context and media map the storefront host owns. Rendered by the
// pages route and (since E1) the home route; legacy `content`
// paragraphs render when the page has no saved or valid layout.
import { headers } from "next/headers";
import { getFormatter } from "next-intl/server";
import { parseDocument, type BlockContext, type MediaMap } from "@baxela/block-kit";
import { resolveBindings } from "@baxela/block-kit/server";
import { blockRegistry } from "@baxela/blocks";
import { BlockRenderer } from "@baxela/block-kit";
import { resolveDisplayCurrency } from "@/lib/display-currency";
import { fetchSettings } from "@/lib/api/site";
import {
  createStorefrontMoney,
  fetchBindingSource,
} from "@/lib/block-kit-host";
import { LiveBlockCapabilitiesProvider } from "@/components/live-block-capabilities";
import type { ApiPage } from "@/lib/api/types";
import type { Locale } from "@/lib/seo/urls";

/** The pipeline renders any layout source, not just a CMS page (E3). */
export type PipelinePageSource = Pick<ApiPage, "layout" | "media"> & {
  slug?: string | null;
};

export async function CmsLayoutPipeline({
  page,
  locale,
  contextSources,
}: {
  page: PipelinePageSource;
  locale: Locale;
  /** E3: host-side values for context.* binding providers (plan §3.4). */
  contextSources?: Record<string, unknown[]>;
}): Promise<React.ReactNode> {
  if (page.layout === null) {
    return null;
  }

  const parsed = parseDocument(page.layout);
  if (!parsed.success) {
    console.warn("[cms] saved layout failed validation; rendering legacy content", {
      slug: page.slug,
      errors: parsed.errors.slice(0, 5),
    });
    return null;
  }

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
    contextSources,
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

  return (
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
}

/** The page's legacy `content`, split into paragraphs. */
export function LegacyParagraphs({ page }: { page: ApiPage }): React.ReactNode {
  const paragraphs = (page.content ?? "")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) {
    return null;
  }

  return (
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
  );
}
