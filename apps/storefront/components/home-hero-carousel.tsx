"use client";

// The homepage hero carousel: slides come from the Carousel module's
// public endpoint (already localized by the request locale and ordered by
// position). The track is a CSS scroll-snap list, so it scrolls natively
// — including with RTL direction and touch — while a thin JS layer adds
// autoplay, prev/next buttons and dot indicators on top.
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { mediaUrl } from "@/lib/media-url";
import type { ApiCarouselSlide } from "@/lib/api/types";

const AUTOPLAY_MS = 6000;

type HeroCarouselProps = {
  slides: ApiCarouselSlide[];
};

export function HeroCarousel({ slides }: HeroCarouselProps) {
  const t = useTranslations("home.home.carousel");

  const trackRef = useRef<HTMLDivElement>(null);
  const scrollTimer = useRef<number | null>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const slideCount = slides.length;

  const scrollToSlide = useCallback((next: number) => {
    const slide = trackRef.current?.children[next] as HTMLElement | undefined;
    // scrollIntoView is direction-agnostic — no scrollLeft sign math for RTL.
    slide?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, []);

  const go = useCallback(
    (next: number) => {
      const wrapped = (next + slideCount) % slideCount;
      setIndex(wrapped);
      scrollToSlide(wrapped);
    },
    [slideCount, scrollToSlide],
  );

  // Autoplay: skipped for a single slide, for visitors who prefer reduced
  // motion, and while the visitor is hovering or focusing the carousel.
  useEffect(() => {
    if (paused || slideCount < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setInterval(() => {
      setIndex((current) => {
        const next = (current + 1) % slideCount;
        scrollToSlide(next);
        return next;
      });
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [paused, slideCount, scrollToSlide]);

  // Keep the dots honest when the visitor scrolls the track by hand.
  // RTL tracks scroll toward negative offsets, hence Math.abs. Debounced
  // so the dot only settles when the snap motion ends.
  const handleScroll = useCallback(() => {
    if (scrollTimer.current !== null) window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => {
      const track = trackRef.current;
      if (!track) return;
      setIndex(Math.min(slideCount - 1, Math.round(Math.abs(track.scrollLeft) / track.clientWidth)));
    }, 100);
  }, [slideCount]);

  useEffect(() => {
    return () => {
      if (scrollTimer.current !== null) window.clearTimeout(scrollTimer.current);
    };
  }, []);

  const externalProps = (slide: ApiCarouselSlide) =>
    slide.target === "_blank"
      ? { target: "_blank" as const, rel: "noopener noreferrer" }
      : {};

  return (
    <section
      className="relative border-b border-border-light"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        ref={trackRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={t("labels.region")}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, slideIndex) => (
          <article
            key={slide.id}
            aria-roledescription="slide"
            aria-label={`${slideIndex + 1} / ${slideCount}`}
            className="w-full shrink-0 snap-center snap-always"
          >
            <div className="relative h-[420px] w-full overflow-hidden bg-muted md:h-[540px]">
              {/* Backend-served storage keys resolve to arbitrary hosts, so a
                  plain img — the next/image pattern here is only for /public. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mediaUrl(slide.image_url)}
                alt={slide.alt_text ?? slide.title ?? ""}
                className="size-full object-cover"
                loading={slideIndex === 0 ? "eager" : "lazy"}
                draggable={false}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0">
                <div className="mx-auto max-w-7xl px-6 pb-16 md:pb-20">
                  <div className="max-w-xl">
                    {slide.title &&
                      (slideIndex === 0 ? (
                        // One h1 per page: the first slide owns it, the rest
                        // are headings like the homepage's other sections.
                        <h1 className="text-4xl font-bold leading-tight text-white md:text-5xl rtl:normal-case rtl:tracking-normal">
                          {slide.title}
                        </h1>
                      ) : (
                        <h2 className="text-4xl font-bold leading-tight text-white md:text-5xl rtl:normal-case rtl:tracking-normal">
                          {slide.title}
                        </h2>
                      ))}
                    {slide.description && (
                      <p className="mt-4 text-lg text-white/85 rtl:normal-case rtl:tracking-normal">
                        {slide.description}
                      </p>
                    )}
                    {slide.url && slide.button_text && (
                      <a
                        href={slide.url}
                        {...externalProps(slide)}
                        className="mt-8 inline-flex h-12 items-center justify-center rounded-default bg-accent px-8 text-base font-medium text-accent-foreground transition-colors hover:bg-accent/90"
                      >
                        {slide.button_text}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {slideCount > 1 && (
        <>
          <button
            type="button"
            aria-label={t("actions.previous_slide")}
            onClick={() => go(index - 1)}
            className="absolute start-4 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-accent"
          >
            {/* Previous points toward the inline start, so the chevron
                mirrors in RTL. */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="size-5 rtl:rotate-180"
            >
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={t("actions.next_slide")}
            onClick={() => go(index + 1)}
            className="absolute end-4 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-accent"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="size-5 rtl:rotate-180"
            >
              <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
            {slides.map((slide, slideIndex) => (
              <button
                key={slide.id}
                type="button"
                aria-label={t("actions.go_to_slide", { number: slideIndex + 1 })}
                aria-current={slideIndex === index}
                onClick={() => go(slideIndex)}
                className={
                  slideIndex === index
                    ? "size-2.5 rounded-full bg-white transition-colors"
                    : "size-2.5 rounded-full bg-white/40 transition-colors hover:bg-white/70"
                }
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
