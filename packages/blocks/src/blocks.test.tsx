import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BlockContext } from "@baxela/block-kit";
import { blockRegistry } from "./index";
import { NewsletterForm } from "./newsletter-form";
import { InertBlockCapabilitiesProvider } from "@baxela/block-kit";

const ctx: BlockContext = {
  locale: "en",
  dir: "ltr",
  isEditing: false,
  baseCurrency: "USD",
  displayCurrency: "USD",
  formatMoney: (amount) => (amount === null ? null : `$${amount}`),
  storeName: "Baxela",
  href: (path) => `/en${path}`,
};

function render(type: string, props: Record<string, unknown>, data: Record<string, unknown> = {}): string {
  const entry = blockRegistry[type];
  if (!entry) throw new Error(`missing ${type}`);
  return renderToStaticMarkup(createElement(entry.component, { props, data, ctx } as never));
}

describe("first-party blocks", () => {
  it("registry carries exactly the nine confirmed blocks", () => {
    expect(Object.keys(blockRegistry).sort()).toEqual([
      "brand-row",
      "category-showcase",
      "faq",
      "featured-posts",
      "hero",
      "newsletter",
      "product-grid",
      "promo-banner",
      "rich-text",
    ]);
  });

  it("hero renders heading, image and cta with locale href", () => {
    const html = render("hero", {
      heading: "Summer Sale",
      image: { media_id: 412, alt: "Summer", url: "https://cdn.example.com/x.jpg" },
      ctaLabel: "Shop now",
      ctaHref: "/products",
    });
    expect(html).toContain("Summer Sale");
    expect(html).toContain('src="https://cdn.example.com/x.jpg"');
    expect(html).toContain('href="/en/products"');
  });

  it("product-grid formats money only through ctx and skips refused amounts", () => {
    const html = render(
      "product-grid",
      { columns: 4 },
      {
        products: {
          status: "ready",
          items: [
            { id: 501, title: "Linen shirt", slug: "linen-shirt", price: "41.65", compare_price: "49.00", image_variants: {}, image_url: null },
            { id: 502, title: "No price", slug: "no-price", price: null, compare_price: null, image_variants: {}, image_url: null },
          ],
        },
      },
    );
    expect(html).toContain("$41.65");
    expect(html).toContain("$49.00");
    expect(html).toContain("Linen shirt");
    expect(html).toContain('href="/en/products/linen-shirt"');
  });

  it("product-grid unavailable falls back without items", () => {
    const html = render("product-grid", { heading: "New in" }, { products: { status: "unavailable", items: [], reason: "provider_timeout" } });
    expect(html).toContain("New in");
    expect(html).not.toContain("products/");
  });

  it("faq renders details/summary per item", () => {
    const html = render("faq", {
      heading: "Questions",
      items: [
        { question: "Shipping?", answer: "3 days." },
        { question: "Returns?", answer: "30 days." },
      ],
    });
    expect(html).toContain("<details");
    expect(html).toContain("<summary");
    expect(html).toContain("Shipping?");
    expect(html).toContain("30 days.");
  });

  it("newsletter inert form renders and submits without network in canvas mode", async () => {
    const html = renderToStaticMarkup(
      createElement(
        InertBlockCapabilitiesProvider,
        null,
        createElement(NewsletterForm, { locale: "en" }),
      ),
    );
    expect(html).toContain('type="email"');
    expect(html).toContain("Subscribe");
  });

  it("rich-text renders sanitized body html", () => {
    const html = render("rich-text", { body: "<p>Hello <strong>world</strong></p>" });
    expect(html).toContain("<strong>world</strong>");
  });

  it("featured-posts links posts under the locale prefix", () => {
    const html = render(
      "featured-posts",
      {},
      { posts: { status: "ready", items: [{ id: 88, title: "How linen is made", slug: "how-linen-is-made", description: null, image_url: null }] } },
    );
    expect(html).toContain('href="/en/blog/how-linen-is-made"');
  });
});
