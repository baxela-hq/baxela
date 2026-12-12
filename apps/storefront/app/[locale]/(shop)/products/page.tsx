import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CmsLayoutPipeline } from "@/components/cms-layout-pipeline";
import ProductCard from "@/components/product-card";
import ProductFilters from "@/components/product-filters";
import { serverApiGet } from "@/lib/api/server";
import { fetchPageTypeLayout } from "@/lib/api/page-types";
import { resolveEditSession } from "@/lib/api/edit-mode";
import { EditLockedBadge } from "@/components/edit-locked-badge";
import { fetchSitePageLabels, fetchSitePageZone } from "@/lib/api/site-pages";
import type {
  ApiPage,
  ApiBrand,
  ApiOptionGroup,
  ApiProduct,
  ApiPublicCategory,
  Paginated,
} from "@/lib/api/types";
import { Link } from "@/i18n/navigation";
import { pageSeo } from "@/lib/seo/metadata";
import { getRequestOrigin } from "@/lib/site-url";
import type { Locale } from "@/lib/seo/urls";

// URL sort value -> backend allowed sort
const SORT_MAP: Record<string, string> = {
  featured: "-id",
  newest: "created_at",
  rating: "-rating",
  price_asc: "price",
  price_desc: "-price",
};

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/products">): Promise<Metadata> {
  const { locale } = await params;
  const origin = await getRequestOrigin();

  // Listing canonical stays the clean path — sorting/filtering/pagination
  // params never vary it (gap-B2 canonical policy).
  return pageSeo({
    title: "Products — Baxela Storefront",
    locale: locale as Locale,
    path: "/products",
    origin,
  });
}

export default async function ProductsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/products">) {
  const { locale } = await params;
  const [t, tCommon, tLayout] = await Promise.all([
    getTranslations("catalog.products"),
    getTranslations("shared.common"),
    getTranslations("shared.layout"),
  ]);

  const sp = await searchParams;
  const query = firstParam(sp.q);
  const sort = firstParam(sp.sort);
  const category = firstParam(sp.category);
  const brand = firstParam(sp.brand);
  const page = Math.max(1, Number.parseInt(firstParam(sp.page) || "1", 10) || 1);
  const sizesParam = firstParam(sp.sizes);
  const sizeIds = sizesParam
    ? sizesParam
        .split(",")
        .map((value) => Number.parseInt(value, 10))
        .filter((value) => Number.isFinite(value))
    : [];
  const maxPriceParam = Number.parseInt(firstParam(sp.max_price), 10);
  const maxPrice = Number.isFinite(maxPriceParam) ? maxPriceParam : null;

  // Categories + brands + option groups (Size, Color, …) first: the category
  // and brand params accept an id or a slug (the links use slugs) and must be
  // resolved to an id for the backend's filters. per_page=100 covers the
  // whole list for the sidebar and the slug lookup.
  const [categoriesPage, brandsPage, optionsPage] = await Promise.all([
    serverApiGet<Paginated<ApiPublicCategory>>(
      "/catalog/public/categories?per_page=100",
    ).catch(() => null),
    serverApiGet<Paginated<ApiBrand>>(
      "/catalog/public/brands?per_page=100",
    ).catch(() => null),
    serverApiGet<Paginated<ApiOptionGroup>>(
      "/catalog/public/options?per_page=100",
    ).catch(() => null),
  ]);
  const categories = categoriesPage?.data ?? [];
  const brands = brandsPage?.data ?? [];
  const optionGroups = optionsPage?.data ?? [];

  const matchedCategory = category
    ? categories.find(
        (c) => String(c.id) === category || c.slug === category,
      )
    : undefined;
  const categoryId =
    matchedCategory?.id ??
    (/^\d+$/.test(category) ? Number(category) : null);

  const matchedBrand = brand
    ? brands.find((b) => String(b.id) === brand || b.slug === brand)
    : undefined;
  const brandId =
    matchedBrand?.id ?? (/^\d+$/.test(brand) ? Number(brand) : null);

  const search = new URLSearchParams();
  search.set("per_page", "9");
  if (page > 1) search.set("page", String(page));
  if (query) search.set("filter[title]", query);
  if (categoryId !== null) {
    search.set("filter[categories.id]", String(categoryId));
  }
  if (brandId !== null) {
    search.set("filter[brand.id]", String(brandId));
  }
  for (const sizeId of sizeIds) {
    search.append("filter[option_value_id]", String(sizeId));
  }
  if (maxPrice !== null) search.set("filter[price_max]", String(maxPrice));
  if (sort && SORT_MAP[sort]) search.set("sort", SORT_MAP[sort]);

  const productsPage = await serverApiGet<Paginated<ApiProduct>>(
    `/catalog/public/products?${search.toString()}`,
  ).catch(() => null);

  const products = productsPage?.data ?? [];

  // E3: with a category chosen and a saved category page-type layout,
  // the layout replaces the coded listing (the category's filtered
  // products travel as the context.category-products binding). No
  // layout — or an unfiltered browse — renders the coded page.
  if (matchedCategory) {
    const categoryLayout = await fetchPageTypeLayout(
      "category",
      locale as string,
    );
    if (categoryLayout !== null) {
      return (
        <CmsLayoutPipeline
          page={{
            layout: categoryLayout.layout as ApiPage["layout"],
            media: categoryLayout.media as ApiPage["media"],
            slug: matchedCategory.slug ?? null,
          }}
          locale={locale as Locale}
          contextSources={{ "context.category-products": products }}
        />
      );
    }
  }
  // Site pages: the coded listing carries the products.list zones
  // above/below and its heading label — fetched only on this coded
  // branch (the category full-replacement above keeps precedence).
  const [topZoneDoc, bottomZoneDoc, labels] = await Promise.all([
    fetchSitePageZone("products.list", "top", locale as string),
    fetchSitePageZone("products.list", "bottom", locale as string),
    fetchSitePageLabels("products.list", locale as string),
  ]);
  const topZone =
    topZoneDoc.state === "document" ? (
      <CmsLayoutPipeline
        page={{
          layout: topZoneDoc.layout as ApiPage["layout"],
          media: topZoneDoc.media as ApiPage["media"],
          source: "site-page:products.list:top",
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
          source: "site-page:products.list:bottom",
        }}
        locale={locale as Locale}
      />
    ) : null;

  // Edit mode (3C): zone documents are tagged for the builder's
  // postMessage routing; coded content carries the locked badge and
  // the heading doubles as a click-to-edit label. All inert without
  // a verified edit session.
  const editing = (await resolveEditSession()) !== null;
  const wrappedTopZone =
    editing && topZone ? <div data-edit-page-type="products.list:top">{topZone}</div> : topZone;
  const wrappedBottomZone =
    editing && bottomZone ? (
      <div data-edit-page-type="products.list:bottom">{bottomZone}</div>
    ) : bottomZone;

  const meta = productsPage?.meta;
  const categoryOptions = categories.map((c) => ({
    id: c.id,
    title: c.title,
    parent_id: c.parent_id,
  }));
  // Slider scale: at least 150, raised to just above the priciest product
  // on the page, rounded up to a clean step of 10.
  const priceBound = Math.ceil(
    Math.max(150, ...products.map((p) => Number(p.price) || 0)) / 10,
  ) * 10;

  const pageHref = (target: number): string => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (sort) params.set("sort", sort);
    if (category) params.set("category", category);
    if (brand) params.set("brand", brand);
    if (sizeIds.length > 0) params.set("sizes", sizeIds.join(","));
    if (maxPrice !== null) params.set("max_price", String(maxPrice));
    if (target > 1) params.set("page", String(target));
    const qs = params.toString();
    return qs ? `/products?${qs}` : "/products";
  };

  const lastPage = meta?.last_page ?? 1;
  const pages = Array.from({ length: lastPage }, (_, i) => i + 1);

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
            {tLayout("header.nav.products")}
          </li>
        </ol>
      </nav>

      {wrappedTopZone}

      <section className="mx-auto max-w-7xl px-6 py-12">
        {editing ? <EditLockedBadge /> : null}
        <h1
          {...(editing && !query ? { "data-edit-label": "products.list:heading" } : {})}
          className="text-3xl font-bold text-foreground rtl:normal-case rtl:tracking-normal"
        >
          {query
            ? t("texts.search_results_title", { query })
            : (labels.heading ?? t("texts.title"))}
        </h1>
        {productsPage ? (
          <p className="mt-2 text-sm text-secondary-text rtl:normal-case rtl:tracking-normal">
            {query
              ? t("texts.search_results_count", { count: meta?.total ?? 0 })
              : t("texts.results_count", {
                  from: meta?.from ?? 0,
                  to: meta?.to ?? 0,
                  total: meta?.total ?? 0,
                })}
          </p>
        ) : null}

        {productsPage === null ? (
          <p
            role="alert"
            className="mt-8 text-base text-secondary-text rtl:normal-case rtl:tracking-normal"
          >
            {tCommon("messages.error.general")}
          </p>
        ) : (
          <ProductFilters
            categories={categoryOptions}
            selectedCategoryId={categoryId}
            brands={brands}
            selectedBrandId={brandId}
            sortValue={sort || "featured"}
            optionGroups={optionGroups}
            selectedOptionValueIds={sizeIds}
            maxPriceValue={maxPrice}
            priceBound={priceBound}
          >
            {products.length > 0 ? (
              <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <p className="text-base text-secondary-text rtl:normal-case rtl:tracking-normal">
                {query
                  ? t("texts.empty_search", { query })
                  : t("texts.empty")}
              </p>
            )}

            {lastPage > 1 ? (
              <nav
                aria-label={t("pagination.labels.navigation")}
                className="mt-12 flex flex-wrap items-center justify-center gap-2"
              >
                <Link
                  href={pageHref(Math.max(1, page - 1))}
                  aria-disabled={page <= 1}
                  className={`rounded-default border border-border px-4 py-2 text-sm transition-colors ${
                    page <= 1
                      ? "pointer-events-none opacity-50"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  {t("pagination.actions.previous")}
                </Link>
                {pages.map((p) => (
                  <Link
                    key={p}
                    href={pageHref(p)}
                    aria-current={p === page ? "page" : undefined}
                    className={
                      p === page
                        ? "rounded-default bg-primary px-4 py-2 text-sm text-primary-foreground"
                        : "rounded-default border border-border px-4 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                    }
                  >
                    {p.toLocaleString()}
                  </Link>
                ))}
                <Link
                  href={pageHref(Math.min(lastPage, page + 1))}
                  aria-disabled={page >= lastPage}
                  className={`rounded-default border border-border px-4 py-2 text-sm transition-colors ${
                    page >= lastPage
                      ? "pointer-events-none opacity-50"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  {t("pagination.actions.next")}
                </Link>
              </nav>
            ) : null}
          </ProductFilters>
        )}
      </section>

      {wrappedBottomZone}
    </>
  );
}
