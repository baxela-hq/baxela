import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  buildBindingRequest,
  validateBindingOutput,
  validateBindingQuery,
} from "./bindings";

const here = dirname(fileURLToPath(import.meta.url));
const contracts = resolve(here, "../../../contracts");

function readFixture(relative: string): unknown {
  return JSON.parse(readFileSync(resolve(contracts, relative), "utf8"));
}

interface QueryCase {
  id: string;
  query?: unknown;
  raw?: string;
  verdict: "valid" | "invalid";
  error?: string;
}

const providerFiles: Array<[string, string]> = [
  ["catalog.products", "fixtures/bindings/catalog.products.json"],
  ["catalog.categories", "fixtures/bindings/catalog.categories.json"],
  ["catalog.brands", "fixtures/bindings/catalog.brands.json"],
  ["content.posts", "fixtures/bindings/content.posts.json"],
  ["navigation.menu", "fixtures/bindings/navigation.menu.json"],
  ["carousel.slides", "fixtures/bindings/carousel.slides.json"],
];

describe("binding query parity fixtures P/C/B/S", () => {
  for (const [provider, file] of providerFiles) {
    const cases = readFixture(file) as QueryCase[];
    for (const c of cases) {
      it(`${provider} ${c.id}: ${c.verdict}`, () => {
        const query = c.raw !== undefined ? JSON.parse(c.raw) : c.query;
        const codes = validateBindingQuery(query, provider);
        if (c.verdict === "valid") {
          expect(codes).toEqual([]);
        } else {
          expect(codes).toContain(c.error);
          expect(codes).toEqual([c.error]);
        }
      });
    }
  }
});

describe("binding output contract O1-O11", () => {
  const golden = () => {
    const text = readFileSync(resolve(contracts, "fixtures/responses/catalog.products.json"), "utf8");
    return JSON.parse(text) as Record<string, unknown>;
  };

  it("golden item is valid", () => {
    expect(validateBindingOutput(golden(), "catalog.products")).toEqual([]);
  });

  it("O1 price removed → output.missing_key:price", () => {
    const item = golden();
    delete item["price"];
    expect(validateBindingOutput(item, "catalog.products")).toEqual(["output.missing_key:price"]);
  });

  it("O2 price null is valid", () => {
    const item = golden();
    item["price"] = null;
    expect(validateBindingOutput(item, "catalog.products")).toEqual([]);
  });

  it("O3 id null → output.null_not_allowed:id", () => {
    const item = golden();
    item["id"] = null;
    expect(validateBindingOutput(item, "catalog.products")).toEqual(["output.null_not_allowed:id"]);
  });

  it("O4 price numeric → output.type:price", () => {
    const item = golden();
    item["price"] = 49;
    expect(validateBindingOutput(item, "catalog.products")).toEqual(["output.type:price"]);
  });

  it("O5 image_variants array → output.type:image_variants", () => {
    const item = golden();
    item["image_variants"] = [];
    expect(validateBindingOutput(item, "catalog.products")).toEqual(["output.type:image_variants"]);
  });

  it("O6 price three fraction digits → output.type:price", () => {
    const item = golden();
    item["price"] = "49.000";
    expect(validateBindingOutput(item, "catalog.products")).toEqual(["output.type:price"]);
  });

  it("O7 undeclared key ignored → valid", () => {
    const item = golden();
    item["foo"] = "x";
    expect(validateBindingOutput(item, "catalog.products")).toEqual([]);
  });

  it("O8 rating_count -1 → output.rule:rating_count", () => {
    const item = golden();
    item["rating_count"] = -1;
    expect(validateBindingOutput(item, "catalog.products")).toEqual(["output.rule:rating_count"]);
  });

  it("O9 promotion {id} → output.missing_key:type", () => {
    const item = golden();
    item["promotion"] = { id: 33 };
    expect(validateBindingOutput(item, "catalog.products")).toEqual(["output.missing_key:type"]);
  });

  it("O10 created_at malformed → output.type:created_at", () => {
    const item = golden();
    item["created_at"] = "2026-13-45";
    expect(validateBindingOutput(item, "catalog.products")).toEqual(["output.type:created_at"]);
  });

  it("O11 posts categories entry reduced to id → output.missing_key:parent_id", () => {
    const post = JSON.parse(readFileSync(resolve(contracts, "fixtures/responses/content.posts.json"), "utf8")) as Record<string, unknown>;
    post["categories"] = [{ id: 4 }];
    expect(validateBindingOutput(post, "content.posts")).toContain("output.missing_key:parent_id");
  });
});

describe("request mappings (§3.4 table)", () => {
  const rows: Array<[string, Record<string, unknown>, string]> = [
    ["catalog.products", { pick: "featured", category_id: null, brand_id: null, limit: 8 }, "/api/v1/catalog/public/products?per_page=8&featured=true"],
    ["catalog.products", { pick: "latest", category_id: null, brand_id: null, limit: 24 }, "/api/v1/catalog/public/products?per_page=24&sort=-created_at"],
    ["catalog.products", { pick: "category", category_id: 15, brand_id: null, limit: 12 }, "/api/v1/catalog/public/products?per_page=12&filter%5Bcategories.id%5D=15"],
    ["catalog.products", { pick: "brand", category_id: null, brand_id: 7, limit: 4 }, "/api/v1/catalog/public/products?per_page=4&filter%5Bbrand.id%5D=7"],
    ["catalog.categories", { featured: true, limit: 12 }, "/api/v1/catalog/public/categories?per_page=12&featured=true"],
    ["catalog.categories", { featured: false, limit: 6 }, "/api/v1/catalog/public/categories?per_page=6"],
    ["catalog.brands", { featured: true, limit: 5 }, "/api/v1/catalog/public/brands?per_page=5&featured=true"],
    ["catalog.brands", { featured: false, limit: 24 }, "/api/v1/catalog/public/brands?per_page=24"],
    ["content.posts", { featured: true, category_slug: null, limit: 3 }, "/api/v1/content/public/posts?per_page=3&featured=true"],
    ["content.posts", { featured: false, category_slug: "guides", limit: 4 }, "/api/v1/content/public/posts?per_page=4&category=guides"],
    ["content.posts", { featured: true, category_slug: "guides", limit: 4 }, "/api/v1/content/public/posts?per_page=4&featured=true&category=guides"],
  ];

  for (const [provider, query, expected] of rows) {
    it(`${provider} → ${expected}`, () => {
      expect(buildBindingRequest(provider, query).url).toBe(expected);
    });
  }
});
