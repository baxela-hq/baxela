import type {
  BlockComponent,
  CatalogProductsOutputItem,
  ProductGridProps,
} from "@baxela/block-kit";

export const ProductGrid: BlockComponent = ({ props, data, ctx }) => {
  const p = props as unknown as ProductGridProps;
  const slot = data["products"];
  const columns = p.columns ?? 4;

  if (!slot || slot.status === "unavailable" || slot.status === "invalid") {
    return p.heading ? <section className="py-8"><h2 className="text-2xl font-semibold">{p.heading}</h2></section> : null;
  }
  if (slot.status === "empty" || slot.items.length === 0) {
    return (
      <section className="py-8">
        {p.heading ? <h2 className="text-2xl font-semibold">{p.heading}</h2> : null}
        <p className="opacity-60">No products to show.</p>
      </section>
    );
  }

  const items = slot.items as unknown as CatalogProductsOutputItem[];
  return (
    <section className="py-8">
      {p.heading ? <h2 className="mb-4 text-2xl font-semibold">{p.heading}</h2> : null}
      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const thumb = item.image_variants?.["thumb"]?.url ?? item.image_url;
          const price = ctx.formatMoney(item.price);
          const compare = ctx.formatMoney(item.compare_price);
          return (
            <a key={item.id} href={ctx.href(`/products/${item.slug ?? item.id}`)} className="flex flex-col gap-2">
              {thumb ? <img src={thumb} alt={item.title ?? ""} className="aspect-square w-full rounded-lg object-cover" /> : null}
              <span className="font-medium">{item.title}</span>
              {price || compare ? (
                <span className="flex gap-2">
                  {price ? <span>{price}</span> : null}
                  {compare && compare !== price ? <span className="opacity-50 line-through">{compare}</span> : null}
                </span>
              ) : null}
            </a>
          );
        })}
      </div>
    </section>
  );
};
