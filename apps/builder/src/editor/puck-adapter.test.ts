import { describe, expect, it } from "vitest";
import type { LayoutDocumentData } from "@baxela/block-kit";
import { blockRegistry } from "@baxela/blocks";
import {
  buildPuckConfig,
  defaultBindingQuery,
  defaultPropsFor,
  documentToPuck,
  fieldToPuckField,
  puckToDocument,
  PuckAdapterAbort,
  richTextHtmlByBlockPath,
  UNSUPPORTED_TYPE,
} from "./puck-adapter";
import { richTextToHtml } from "./richtext";

const sampleDocument: LayoutDocumentData = {
  version: 1,
  blocks: [
    {
      id: "b1",
      type: "hero",
      schemaVersion: 1,
      props: {
        heading: "Summer Sale",
        image: { media_id: 412, alt: "Summer" },
        align: "center",
      },
    },
    {
      id: "b2",
      type: "product-grid",
      schemaVersion: 1,
      props: {
        columns: 4,
        products: {
          provider: "catalog.products",
          query: { pick: "featured", category_id: null, brand_id: null, limit: 8 },
        },
      },
    },
    {
      id: "b3",
      type: "rich-text",
      schemaVersion: 1,
      props: { body: "<p>Hello <strong>world</strong></p>" },
    },
  ],
};

describe("documentToPuck (§3.2)", () => {
  it("spreads props with id last", () => {
    const puck = documentToPuck(sampleDocument, blockRegistry);
    expect(puck.content[0]).toEqual({
      type: "hero",
      props: expect.objectContaining({ id: "b1", heading: "Summer Sale" }),
    });
    expect(puck.content[1].props.products).toEqual(
      sampleDocument.blocks[1].props.products,
    );
  });

  it("unknown types become $unsupported placeholders", () => {
    const doc: LayoutDocumentData = {
      version: 1,
      blocks: [{ id: "x1", type: "mystery-block", schemaVersion: 1, props: { a: 1 } }],
    };
    const puck = documentToPuck(doc, blockRegistry);
    expect(puck.content[0].type).toBe(UNSUPPORTED_TYPE);
    expect(puck.content[0].props.originalType).toBe("mystery-block");
    expect(puck.content[0].props.originalProps).toEqual({ a: 1 });
  });

  it("null document yields empty content", () => {
    expect(documentToPuck(null, blockRegistry).content).toEqual([]);
  });
});

describe("puckToDocument (§3.2)", () => {
  it("round-trips a document", () => {
    const puck = documentToPuck(sampleDocument, blockRegistry);
    const back = puckToDocument(puck, blockRegistry);
    expect(back).toEqual(sampleDocument);
  });

  it("drops root and strips puck/editMode, regenerates missing ids", () => {
    const puck = documentToPuck(sampleDocument, blockRegistry);
    puck.root = { props: { title: "ignored" } };
    puck.content[0].props = {
      ...puck.content[0].props,
      puck: { renderPropNames: [] },
      editMode: true,
    };
    delete puck.content[1].props.id;
    const back = puckToDocument(puck, blockRegistry, () => "fresh-id");
    expect(back.blocks[0].id).toBe("b1");
    expect(back.blocks[0].props).not.toHaveProperty("puck");
    expect(back.blocks[0].props).not.toHaveProperty("editMode");
    expect(back.blocks[1].id).toBe("fresh-id");
  });

  it("aborts on non-empty zones", () => {
    const puck = documentToPuck(sampleDocument, blockRegistry);
    puck.zones = { "hero:content": [{ type: "hero", props: { id: "z1" } }] };
    expect(() => puckToDocument(puck, blockRegistry)).toThrow(PuckAdapterAbort);
    try {
      puckToDocument(puck, blockRegistry);
    } catch (err) {
      expect((err as PuckAdapterAbort).reason).toBe("zones");
    }
  });

  it("aborts while a $unsupported placeholder remains", () => {
    const puck = documentToPuck(sampleDocument, blockRegistry);
    puck.content.push({
      type: UNSUPPORTED_TYPE,
      props: { id: "u1", originalType: "gone-block" },
    });
    expect(() => puckToDocument(puck, blockRegistry)).toThrow(/gone-block/);
  });

  it("aborts on slot-shaped props", () => {
    const puck = documentToPuck(sampleDocument, blockRegistry);
    puck.content[0].props.slots = [{ type: "hero", props: { heading: "Nested" } }];
    try {
      puckToDocument(puck, blockRegistry);
      expect.unreachable();
    } catch (err) {
      expect((err as PuckAdapterAbort).reason).toBe("slot");
    }
  });

  it("prunes empty optional text fields but keeps required ones for validation", () => {
    const puck = documentToPuck(sampleDocument, blockRegistry);
    // Hero: ctaLabel/ctaHref optional and empty in Puck's editing
    // state; heading (required) emptied deliberately.
    puck.content[0].props.ctaLabel = "";
    puck.content[0].props.ctaHref = "";
    puck.content[0].props.heading = "";
    const back = puckToDocument(puck, blockRegistry);
    expect(back.blocks[0].props).not.toHaveProperty("ctaLabel");
    expect(back.blocks[0].props).not.toHaveProperty("ctaHref");
    expect(back.blocks[0].props.heading).toBe("");
  });

  it("converts Tiptap JSON richtext to canonical HTML", () => {
    const puck = documentToPuck(sampleDocument, blockRegistry);
    puck.content[2].props.body = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Hello " },
            { type: "text", marks: [{ type: "bold" }], text: "world" },
          ],
        },
      ],
    };
    const back = puckToDocument(puck, blockRegistry);
    expect(back.blocks[2].props.body).toBe("<p>Hello <strong>world</strong></p>");
  });
});

describe("richTextHtmlByBlockPath (canvas element workaround)", () => {
  it("collects canonical HTML by block and field", () => {
    const puck = documentToPuck(sampleDocument, blockRegistry);
    expect(richTextHtmlByBlockPath(puck.content, blockRegistry)).toEqual({
      "b3.body": "<p>Hello <strong>world</strong></p>",
    });
  });
});

describe("richTextToHtml shapes (Step 0.1)", () => {
  it("passes HTML strings through", () => {
    expect(richTextToHtml("<p>Hi</p>")).toBe("<p>Hi</p>");
  });

  it("serializes headings", () => {
    const html = richTextToHtml({
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 3 },
          content: [{ type: "text", text: "Title" }],
        },
      ],
    });
    expect(html).toContain("<h3>Title</h3>");
  });
});

describe("field adapters (§3.2 table)", () => {
  const deps = { openMediaPicker: () => {}, validateLink: () => true };

  it("maps every manifest kind to its Puck field", () => {
    expect(fieldToPuckField("t", { kind: "text" }, deps)).toMatchObject({ type: "text" });
    expect(fieldToPuckField("t", { kind: "textarea" }, deps)).toMatchObject({ type: "textarea" });
    expect(fieldToPuckField("t", { kind: "number", min: 1, max: 6 }, deps)).toMatchObject({
      type: "number",
      min: 1,
      max: 6,
    });
    expect(fieldToPuckField("t", { kind: "boolean" }, deps)).toMatchObject({ type: "checkbox" });
    expect(fieldToPuckField("t", { kind: "select", options: ["a", "b"] }, deps)).toMatchObject({
      type: "select",
      options: [
        { label: "a", value: "a" },
        { label: "b", value: "b" },
      ],
    });
    expect(fieldToPuckField("t", { kind: "radio", options: ["a"] }, deps)).toMatchObject({
      type: "radio",
    });
    expect(fieldToPuckField("t", { kind: "color" }, deps)).toMatchObject({ type: "custom" });
    expect(fieldToPuckField("t", { kind: "link" }, deps)).toMatchObject({ type: "custom" });
    expect(fieldToPuckField("t", { kind: "image" }, deps)).toMatchObject({ type: "custom" });
    expect(
      fieldToPuckField("t", { kind: "array", items: { kind: "text" } }, deps),
    ).toMatchObject({ type: "array" });
    expect(
      fieldToPuckField("t", { kind: "object", fields: { a: { kind: "text" } } }, deps),
    ).toMatchObject({ type: "object" });
  });

  it("richtext always carries heading levels [2, 3, 4]", () => {
    const field = fieldToPuckField("body", { kind: "richtext" }, deps) as {
      options?: { heading?: { levels: number[] } };
    };
    expect(field.options?.heading?.levels).toEqual([2, 3, 4]);
  });

  it("array of objects nests object field adapters", () => {
    const field = fieldToPuckField(
      "items",
      {
        kind: "array",
        items: {
          kind: "object",
          fields: {
            question: { kind: "text", required: true },
            answer: { kind: "textarea", required: true },
          },
        },
      },
      deps,
    ) as { arrayFields?: Record<string, { type: string }> };
    expect(field.arrayFields?.question.type).toBe("text");
    expect(field.arrayFields?.answer.type).toBe("textarea");
  });
});

describe("config assembly", () => {
  const ctx = {
    locale: "en",
    dir: "ltr" as const,
    isEditing: true,
    baseCurrency: "USD",
    displayCurrency: "USD",
    formatMoney: (amount: string | null) => amount,
    storeName: "Baxela",
    href: (path: string) => path,
  };

  it("builds one Puck component per registered block plus $unsupported", () => {
    const config = buildPuckConfig(blockRegistry, {
      ctx,
      openMediaPicker: () => {},
    }) as unknown as { components: Record<string, { fields: Record<string, unknown>; defaultProps: Record<string, unknown> }> };
    expect(Object.keys(config.components).sort()).toEqual([
      "$unsupported",
      "brand-row",
      "category-showcase",
      "faq",
      "featured-posts",
      "hero",
      "newsletter",
      "product-detail",
      "product-grid",
      "promo-banner",
      "rich-text",
    ]);
    // Binding slots surface as fields; defaults keep them unbound.
    expect(config.components["product-grid"].fields).toHaveProperty("products");
    expect(config.components["product-grid"].defaultProps.products).toBeNull();
    expect(config.components["hero"].fields).toHaveProperty("image");
    expect(config.components["rich-text"].fields.body).toMatchObject({
      type: "richtext",
      options: { heading: { levels: [2, 3, 4] } },
    });
  });

  it("defaultPropsFor fills manifest defaults (hero align start, grid columns 4)", () => {
    const hero = defaultPropsFor(blockRegistry.hero.manifest);
    expect(hero.align).toBe("start");
    const grid = defaultPropsFor(blockRegistry["product-grid"].manifest);
    expect(grid.columns).toBe(4);
    const posts = defaultPropsFor(blockRegistry["featured-posts"].manifest);
    expect(posts.columns).toBe(3);
  });
});

describe("binding defaults (§3.4)", () => {
  it("catalog.products defaults to featured/null/null/8", () => {
    expect(defaultBindingQuery("catalog.products")).toEqual({
      pick: "featured",
      category_id: null,
      brand_id: null,
      limit: 8,
    });
  });

  it("content.posts defaults keep category_slug nullable", () => {
    expect(defaultBindingQuery("content.posts")).toEqual({
      featured: false,
      category_slug: null,
      limit: 8,
    });
  });
});
