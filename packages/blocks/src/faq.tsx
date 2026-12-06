import type { BlockComponent, FaqProps } from "@baxela/block-kit";

export const Faq: BlockComponent = ({ props }) => {
  const p = props as unknown as FaqProps;
  const items = p.items ?? [];
  if (!p.heading && items.length === 0) return null;
  return (
    <section className="py-8">
      {p.heading ? <h2 className="mb-4 text-2xl font-semibold">{p.heading}</h2> : null}
      <div className="flex flex-col gap-2">
        {items.map((item, index) => (
          <details key={index} className="rounded-lg border px-4 py-3">
            <summary className="cursor-pointer font-medium">{item.question}</summary>
            <p className="mt-2 opacity-80">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
};
