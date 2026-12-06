import type {
  BlockComponent,
  CatalogCategoriesOutputItem,
  CategoryShowcaseProps,
} from "@baxela/block-kit";

export const CategoryShowcase: BlockComponent = ({ props, data, ctx }) => {
  const p = props as unknown as CategoryShowcaseProps;
  const slot = data["categories"];
  if (!slot || slot.status === "unavailable" || slot.status === "invalid") {
    return p.heading ? <section className="py-8"><h2 className="text-2xl font-semibold">{p.heading}</h2></section> : null;
  }
  if (slot.status === "empty" || slot.items.length === 0) return null;

  const items = slot.items as unknown as CatalogCategoriesOutputItem[];
  const alignClass =
    p.align === "center" ? "text-center" : p.align === "end" ? "text-end" : "text-start";
  return (
    <section className={`py-8 ${alignClass}`}>
      {p.heading ? <h2 className="mb-4 text-2xl font-semibold">{p.heading}</h2> : null}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {items.map((item) => (
          <a key={item.id} href={ctx.href("/products")} className="flex flex-col gap-2">
            {item.image_url ? (
              <img src={item.image_url} alt={item.title ?? ""} className="aspect-square w-full rounded-lg object-cover" />
            ) : null}
            <span className="font-medium">{item.title}</span>
          </a>
        ))}
      </div>
    </section>
  );
};
