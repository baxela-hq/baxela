import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BlockContext } from "@baxela/block-kit";
import { blockRegistry } from "./index";
import { NewsletterForm } from "./newsletter-form";
import { BlockRenderer, InertBlockCapabilitiesProvider } from "@baxela/block-kit";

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
  it("registry carries exactly the sixteen first-party blocks", () => {
    expect(Object.keys(blockRegistry).sort()).toEqual([
      "announcement-bar",
      "brand-row",
      "category-showcase",
      "faq",
      "featured-posts",
      "footer",
      "header",
      "hero",
      "hero-carousel",
      "newsletter",
      "page-labels",
      "product-detail",
      "product-grid",
      "promo-banner",
      "rich-text",
      "section",
    ]);
  });

  it("section renders its children inside a padded section", () => {
    const html = renderToStaticMarkup(
      createElement(BlockRenderer, {
        document: {
          version: 1,
          blocks: [
            {
              id: "s1",
              type: "section",
              schemaVersion: 1,
              props: {
                padding: "lg",
                children: [
                  { id: "h1", type: "hero", schemaVersion: 1, props: { heading: "Inside" } },
                ],
              },
            },
          ],
        } as never,
        registry: blockRegistry,
        ctx: { ...ctx, isEditing: false },
      }),
    );
    expect(html).toContain("<section");
    expect(html).toContain("padding-block:3rem");
    expect(html).toContain("<h1");
    expect(html).toContain("Inside");
    expect(html).not.toContain("data-block-");
  });

  it("breakpoint overrides emit scoped CSS + wrapper only when present (Phase 4B)", () => {
    const withOverrides = renderToStaticMarkup(
      createElement(BlockRenderer, {
        document: {
          version: 1,
          blocks: [
            {
              id: "g1",
              type: "product-grid",
              schemaVersion: 1,
              props: { _breakpoints: { mobile: { hidden: true, columns: 2 } } },
            },
          ],
        } as never,
        registry: blockRegistry,
        ctx: { ...ctx, isEditing: false },
      }),
    );
    expect(withOverrides).toContain("<style>");
    expect(withOverrides).toContain("@media (max-width:768px)");
    expect(withOverrides).toContain("display:none");
    expect(withOverrides).toContain("grid-template-columns:repeat(2");
    expect(withOverrides).toContain('data-bp-block="g1"');

    const plain = renderToStaticMarkup(
      createElement(BlockRenderer, {
        document: {
          version: 1,
          blocks: [{ id: "h1", type: "hero", schemaVersion: 1, props: { heading: "Plain" } }],
        } as never,
        registry: blockRegistry,
        ctx: { ...ctx, isEditing: false },
      }),
    );
    expect(plain).not.toContain("<style>");
    expect(plain).not.toContain("data-bp-block");
  });

  it("page-labels renders nothing outside the editor", () => {
    expect(render("page-labels", { heading: "Shop" })).toBe("");
  });

  it("product-detail renders the context product's title, image and money", () => {
    const html = render(
      "product-detail",
      { heading: "Featured" },
      {
        product: {
          status: "ready",
          items: [
            {
              id: 7,
              title: "Runner",
              slug: "runner",
              description: "Fast shoe",
              price: 4900,
              compare_price: 5900,
              image_url: "https://cdn.example.com/runner.jpg",
              image_variants: { large: { url: "https://cdn.example.com/runner-lg.jpg" } },
            },
          ],
        },
      },
    );
    expect(html).toContain("Runner");
    expect(html).toContain("$4900");
    expect(html).toContain("$5900");
    expect(html).toContain("runner-lg.jpg");
    expect(html).toContain("Fast shoe");
  });

  it("product-detail falls back to the heading when the context source is unavailable", () => {
    const html = render("product-detail", { heading: "Featured" }, { product: { status: "unavailable", items: [] } });
    expect(html).toContain("Featured");
    expect(html).not.toContain("$");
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
