import {
  type BlockComponent,
  type CarouselSlidesOutputItem,
  type SlotResult,
} from "@baxela/block-kit";
import { chromeHref, chromeTarget } from "./chrome-href";
import { HeroCarouselView, type HeroSlide } from "./hero-carousel-view";

export const HeroCarousel: BlockComponent = ({ data, ctx }) => {
  const slot = data["slides"] as SlotResult<CarouselSlidesOutputItem> | null | undefined;
  // An unavailable or invalid carousel binding renders nothing — the
  // rest of the page carries on (C14: per-slot failure isolation). An
  // empty result (no active carousel) is the merchant's documented
  // state for tenants without one and renders nothing either.
  if (!slot || slot.status !== "ready") return null;

  const slides: HeroSlide[] = slot.items
    .flatMap((carousel) => carousel.slides ?? [])
    .map((slide) => ({
      id: slide.id,
      // Storage keys resolve through the host; without a resolver (the
      // editor canvas) the raw key stands in.
      imageUrl: ctx.resolveMedia ? ctx.resolveMedia(slide.image_url) : slide.image_url,
      altText: slide.alt_text ?? slide.title ?? "",
      href: slide.url ? chromeHref(slide.url, ctx) : null,
      target: chromeTarget(slide.target),
      title: slide.title ?? null,
      description: slide.description ?? null,
      buttonText: slide.button_text ?? null,
    }));

  if (slides.length === 0) return null;

  return <HeroCarouselView slides={slides} locale={ctx.locale} />;
};
