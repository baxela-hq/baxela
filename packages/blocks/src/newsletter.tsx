import type { BlockComponent, NewsletterProps } from "@baxela/block-kit";
import { NewsletterForm } from "./newsletter-form";

export const Newsletter: BlockComponent = ({ props, ctx }) => {
  const p = props as unknown as NewsletterProps;
  return (
    <section className="flex flex-col gap-3 py-8">
      <h2 className="text-2xl font-semibold">{p.heading}</h2>
      {p.subheading ? <p className="opacity-80">{p.subheading}</p> : null}
      <NewsletterForm locale={ctx.locale} />
    </section>
  );
};
