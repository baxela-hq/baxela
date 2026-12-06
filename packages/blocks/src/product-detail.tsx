import type {
  BlockComponent,
  CatalogProductsOutputItem,
  ProductDetailProps,
} from "@baxela/block-kit";

/**
 * E3: the product page's bound block — everything renders from the
 * `context.product` source the storefront injects (the product being
 * viewed), never from a network fetch. Fallbacks mirror ProductGrid's
 * slot semantics: unavailable/invalid → heading-only, empty → nothing.
 */
export const ProductDetail: BlockComponent = ({ props, data, ctx }) => {
  const p = props as unknown as ProductDetailProps;
  const slot = data["product"];

  if (!slot || slot.status !== "ready" || slot.items.length === 0) {
    return p.heading ? (
      <section className="py-8">
        <h1 className="text-3xl font-semibold">{p.heading}</h1>
      </section>
    ) : null;
  }

  const item = slot.items[0] as unknown as CatalogProductsOutputItem;
  const thumb = item.image_variants?.["large"]?.url ?? item.image_variants?.["thumb"]?.url ?? item.image_url;
  const price = ctx.formatMoney(item.price);
  const compare = ctx.formatMoney(item.compare_price);

  return (
    <section className="flex flex-col gap-6 py-8 md:flex-row">
      <div className="aspect-square w-full max-w-xl overflow-hidden rounded-lg bg-black/5 md:w-1/2">
        {thumb ? <img src={thumb} alt={item.title ?? ""} className="size-full object-cover" /> : null}
      </div>
      <div className="flex flex-1 flex-col items-start gap-4">
        {p.heading ? <p className="text-sm font-medium uppercase tracking-wide opacity-60">{p.heading}</p> : null}
        <h1 className="text-3xl font-semibold">{item.title}</h1>
        {price || compare ? (
          <span className="flex gap-3 text-lg">
            {price ? <span>{price}</span> : null}
            {compare && compare !== price ? <span className="opacity-50 line-through">{compare}</span> : null}
          </span>
        ) : null}
        {item.description ? <p className="leading-7 opacity-80">{item.description}</p> : null}
      </div>
    </section>
  );
};
