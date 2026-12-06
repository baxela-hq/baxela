import { describe, expect, it, vi } from "vitest";
import type { LayoutDocumentData } from "../document";
import { resolveBindings } from "./resolve";

const doc: LayoutDocumentData = {
  version: 1,
  blocks: [
    {
      id: "b1",
      type: "product-grid",
      schemaVersion: 1,
      props: {
        products: {
          provider: "catalog.products",
          query: { pick: "featured", category_id: null, brand_id: null, limit: 8 },
        },
      },
    },
    {
      id: "b2",
      type: "product-grid",
      schemaVersion: 1,
      props: {
        products: {
          provider: "catalog.products",
          query: { pick: "featured", category_id: null, brand_id: null, limit: 8 },
        },
      },
    },
    {
      id: "b3",
      type: "category-showcase",
      schemaVersion: 1,
      props: {
        categories: {
          provider: "catalog.categories",
          query: { featured: true, limit: 12 },
        },
      },
    },
  ],
};

describe("storefront resolution pipeline (§3.4)", () => {
  it("dedupes identical sources into one request and fans out by slot", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.startsWith("/api/v1/catalog/public/products")) {
        return { data: [{ id: 501, title: "Linen shirt", slug: "linen-shirt", description: null, price: "41.65", compare_price: "49.00", brand: null, promotion: null, image_url: null, image_variants: {}, rating_avg: null, rating_count: 0, created_at: null }] };
      }
      return { data: [{ id: 15, parent_id: null, position: 2, image_url: null, title: "Shirts", slug: "shirts" }] };
    });

    const results = await resolveBindings({ document: doc, fetcher, locale: "en", tenantHost: "a.localhost" });

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(results["b1"]?.["products"]?.status).toBe("ready");
    expect(results["b2"]?.["products"]?.status).toBe("ready");
    expect(results["b3"]?.["categories"]?.status).toBe("ready");

    const [, init] = fetcher.mock.calls[0] as unknown as [string, { headers: Record<string, string>; signal: AbortSignal }];
    expect(init.headers["X-Tenant-Host"]).toBe("a.localhost");
    expect(init.headers["Accept-Language"]).toBe("en");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("invalid query → invalid slot without fetching", async () => {
    const fetcher = vi.fn(async () => ({ data: [] }));
    const bad: LayoutDocumentData = {
      version: 1,
      blocks: [
        {
          id: "bx",
          type: "product-grid",
          schemaVersion: 1,
          props: {
            products: {
              provider: "catalog.products",
              query: { pick: "latest", category_id: 15, brand_id: null, limit: 8 },
            },
          },
        },
      ],
    };
    const results = await resolveBindings({ document: bad, fetcher, locale: "en" });
    expect(fetcher).not.toHaveBeenCalled();
    expect(results["bx"]?.["products"]).toEqual({
      status: "invalid",
      items: [],
      reason: "query.rule:category_id",
    });
  });

  it("invalid output → invalid slot with output reason", async () => {
    const fetcher = vi.fn(async () => ({
      data: [{ id: 501, title: "X", slug: "x", description: null, price: 49, compare_price: null, brand: null, promotion: null, image_url: null, image_variants: {}, rating_avg: null, rating_count: 0, created_at: null }],
    }));
    const results = await resolveBindings({ document: doc, fetcher, locale: "en" });
    expect(results["b1"]?.["products"]).toEqual({
      status: "invalid",
      items: [],
      reason: "output.type:price",
    });
  });

  it("fetcher failure → unavailable/provider_error (never throws)", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("network down");
    });
    const results = await resolveBindings({ document: doc, fetcher, locale: "en" });
    expect(results["b1"]?.["products"]?.status).toBe("unavailable");
    expect(results["b1"]?.["products"]?.reason).toBe("provider_error");
  });

  it("per-request abort → unavailable/provider_timeout", async () => {
    const fetcher = vi.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener("abort", () =>
            reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
          );
        }),
    );
    const results = await resolveBindings({
      document: doc,
      fetcher: fetcher as never,
      locale: "en",
      perRequestMs: 30,
    });
    expect(results["b1"]?.["products"]?.status).toBe("unavailable");
    expect(results["b1"]?.["products"]?.reason).toBe("provider_timeout");
  });

  it("context providers resolve from host data, never the fetcher (E3)", async () => {
    const fetcher = vi.fn(async () => ({ data: [] }));
    const contextDoc: LayoutDocumentData = {
      version: 1,
      blocks: [
        {
          id: "d1",
          type: "product-detail",
          schemaVersion: 1,
          props: {
            product: { provider: "context.product", query: {} },
          },
        },
      ],
    };
    const results = await resolveBindings({
      document: contextDoc,
      fetcher,
      locale: "en",
      contextSources: {
        "context.product": [
          {
            id: 7,
            title: "Runner",
            slug: "runner",
            description: null,
            price: "49.00",
            compare_price: null,
            brand: null,
            promotion: null,
            image_url: null,
            image_variants: {},
            rating_avg: null,
            rating_count: 0,
            created_at: null,
          },
        ],
      },
    });
    expect(fetcher).not.toHaveBeenCalled();
    expect(results["d1"]?.["product"]?.status).toBe("ready");
    expect(results["d1"]?.["product"]?.items[0]).toMatchObject({ id: 7, title: "Runner" });
  });

  it("a context provider without host data resolves unavailable/no_context (the editor preview)", async () => {
    const fetcher = vi.fn(async () => ({ data: [] }));
    const contextDoc: LayoutDocumentData = {
      version: 1,
      blocks: [
        {
          id: "d1",
          type: "product-detail",
          schemaVersion: 1,
          props: {
            product: { provider: "context.product", query: {} },
          },
        },
      ],
    };
    const results = await resolveBindings({ document: contextDoc, fetcher, locale: "en" });
    expect(fetcher).not.toHaveBeenCalled();
    expect(results["d1"]?.["product"]).toMatchObject({ status: "unavailable", reason: "no_context" });
  });
});
