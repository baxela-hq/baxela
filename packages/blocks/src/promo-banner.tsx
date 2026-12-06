import type { BlockComponent, PromoBannerProps } from "@baxela/block-kit";

export const PromoBanner: BlockComponent = ({ props, ctx }) => {
  const p = props as unknown as PromoBannerProps;
  const alignClass =
    p.align === "center" ? "items-center text-center" : p.align === "end" ? "items-end text-end" : "items-start text-start";
  const ctaHref =
    p.ctaHref != null && p.ctaHref.startsWith("http") ? p.ctaHref : p.ctaHref ? ctx.href(p.ctaHref) : null;

  return (
    <section className={`flex flex-col gap-2 rounded-lg bg-black px-6 py-8 text-white dark:bg-white dark:text-black ${alignClass}`}>
      <h2 className="text-2xl font-bold">{p.heading}</h2>
      {p.subheading ? <p className="opacity-80">{p.subheading}</p> : null}
      {p.ctaLabel && ctaHref ? (
        <a href={ctaHref} className="mt-2 rounded-md bg-white px-4 py-2 text-black dark:bg-black dark:text-white">
          {p.ctaLabel}
        </a>
      ) : null}
    </section>
  );
};
