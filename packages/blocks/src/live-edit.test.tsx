import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BlockRenderer,
  defaultManifests,
  type BlockContext,
  type BlockManifest,
  type BlockRegistry,
  type LayoutDocumentData,
} from "@baxela/block-kit";

const manifest: BlockManifest = {
  type: "stub-hero",
  label: "Stub hero",
  category: "content",
  schemas: [{ version: 1, fields: { heading: { kind: "text", required: true } } }],
  liveEdit: { heading: "h1" },
};

const registry: BlockRegistry = {
  "stub-hero": {
    manifest,
    component: ({ props }) =>
      createElement("section", null, createElement("h1", null, String(props.heading))),
  },
};

function ctx(isEditing: boolean): BlockContext {
  return {
    locale: "en",
    dir: "ltr",
    isEditing,
    baseCurrency: "USD",
    displayCurrency: "USD",
    formatMoney: (amount) => (amount === null ? null : `$${amount}`),
    storeName: "Baxela",
    href: (path) => `/en${path}`,
  };
}

const document: LayoutDocumentData = {
  version: 1,
  blocks: [{ id: "b1", type: "stub-hero", schemaVersion: 1, props: { heading: "Hi" } }],
};

describe("live-edit instrumentation", () => {
  it("stays inert outside the editor: no data-block- attributes when isEditing is false", () => {
    const html = renderToStaticMarkup(
      <BlockRenderer document={document} registry={registry} ctx={ctx(false)} />,
    );
    expect(html).toBe("<section><h1>Hi</h1></section>");
    expect(html).not.toContain("data-block-");
  });

  it("wraps blocks in a data-block-id element while editing", () => {
    const html = renderToStaticMarkup(
      <BlockRenderer document={document} registry={registry} ctx={ctx(true)} />,
    );
    expect(html).toContain('data-block-id="b1"');
    expect(html).toContain("<h1>Hi</h1>");
  });

  it("declares only string selectors in the canonical manifests", () => {
    for (const [type, entry] of Object.entries(defaultManifests)) {
      for (const [prop, selector] of Object.entries(entry.liveEdit ?? {})) {
        expect(typeof selector, `${type}.liveEdit.${prop}`).toBe("string");
        expect(selector.length, `${type}.liveEdit.${prop}`).toBeGreaterThan(0);
        expect(entry.schemas[0]?.fields).toHaveProperty(prop);
      }
    }
    expect(defaultManifests["hero"]?.liveEdit).toEqual({
      heading: "h1",
      subheading: "p",
      ctaLabel: "a",
    });
    expect(defaultManifests["footer"]?.liveEdit).toEqual({ tagline: "p.max-w-xs" });
    expect(defaultManifests["hero-carousel"]?.liveEdit).toBeUndefined();
  });
});
