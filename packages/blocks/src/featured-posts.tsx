import type {
  BlockComponent,
  ContentPostsOutputItem,
  FeaturedPostsProps,
} from "@baxela/block-kit";

export const FeaturedPosts: BlockComponent = ({ props, data, ctx }) => {
  const p = props as unknown as FeaturedPostsProps;
  const slot = data["posts"];
  if (!slot || slot.status === "unavailable" || slot.status === "invalid") {
    return p.heading ? <section className="py-8"><h2 className="text-2xl font-semibold">{p.heading}</h2></section> : null;
  }
  if (slot.status === "empty" || slot.items.length === 0) return null;

  const items = slot.items as unknown as ContentPostsOutputItem[];
  const columns = p.columns ?? 3;
  return (
    <section className="py-8">
      {p.heading ? <h2 className="mb-4 text-2xl font-semibold">{p.heading}</h2> : null}
      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {items.map((item) => (
          <a key={item.id} href={ctx.href(`/blog/${item.slug ?? item.id}`)} className="flex flex-col gap-2">
            {item.image_url ? (
              <img src={item.image_url} alt={item.title ?? ""} className="aspect-video w-full rounded-lg object-cover" />
            ) : null}
            <span className="font-medium">{item.title}</span>
            {item.description ? <span className="text-sm opacity-70">{item.description}</span> : null}
          </a>
        ))}
      </div>
    </section>
  );
};
