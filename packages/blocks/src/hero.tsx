import type { BlockComponent, HeroProps } from "@baxela/block-kit";

export const Hero: BlockComponent = ({ props, ctx }) => {
  const p = props as unknown as HeroProps;
  const image = p.image as
    | { media_id: number; alt: string; url?: string | null; variants?: Record<string, { url: string }> }
    | null
    | undefined;
  const alignClass =
    p.align === "center" ? "items-center text-center" : p.align === "end" ? "items-end text-end" : "items-start text-start";
  const ctaHref =
    p.ctaHref != null && p.ctaHref.startsWith("http") ? p.ctaHref : p.ctaHref ? ctx.href(p.ctaHref) : null;

  return (
    <section className={`flex flex-col gap-4 py-10 ${alignClass}`}>
      <h1 className="text-4xl font-bold">{p.heading}</h1>
      {p.subheading ? <p className="max-w-2xl text-lg opacity-80">{p.subheading}</p> : null}
      {image?.url ? <img src={image.url} alt={image.alt ?? ""} className="w-full max-w-3xl rounded-lg object-cover" /> : null}
      {p.ctaLabel && ctaHref ? (
        <a href={ctaHref} className="rounded-md bg-black px-5 py-2.5 text-white dark:bg-white dark:text-black">
          {p.ctaLabel}
        </a>
      ) : null}
    </section>
  );
};
