import type {
  BlockComponent,
  BrandRowProps,
  CatalogBrandsOutputItem,
} from "@baxela/block-kit";

export const BrandRow: BlockComponent = ({ props, data, ctx }) => {
  const p = props as unknown as BrandRowProps;
  const slot = data["brands"];
  if (!slot || slot.status === "unavailable" || slot.status === "invalid") {
    return p.heading ? <section className="py-8"><h2 className="text-2xl font-semibold">{p.heading}</h2></section> : null;
  }
  if (slot.status === "empty" || slot.items.length === 0) return null;

  const items = slot.items as unknown as CatalogBrandsOutputItem[];
  const alignClass =
    p.align === "center" ? "text-center" : p.align === "end" ? "text-end" : "text-start";
  return (
    <section className={`py-8 ${alignClass}`}>
      {p.heading ? <h2 className="mb-4 text-2xl font-semibold">{p.heading}</h2> : null}
      <div className="flex flex-wrap gap-6">
        {items.map((item) => (
          <a key={item.id} href={ctx.href(`/brands/${item.slug ?? item.id}`)} className="flex flex-col items-center gap-2">
            {item.image_url ? <img src={item.image_url} alt={item.title ?? ""} className="h-12 w-auto object-contain" /> : null}
            <span>{item.title}</span>
          </a>
        ))}
      </div>
    </section>
  );
};
