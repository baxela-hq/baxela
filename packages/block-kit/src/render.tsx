// BlockRenderer (plan §9.1): registry lookup, schema-version handling,
// rich-text sanitizing, media enrichment, unknown-type skip. One
// renderer serves the storefront (Step D) and the builder canvas +
// preview (Step C Task 4); the block components themselves come from
// @baxela/blocks.

import { createElement, type ReactNode } from "react";
import { InstrumentedBlock } from "./instrumentation";
import type {
  BlockManifest,
  FieldSpec,
  LayoutBlock,
  LayoutDocumentData,
} from "./document";
import { sanitizeRichText } from "./sanitize";

export interface BlockContext {
  locale: string;
  dir: "ltr" | "rtl";
  isEditing: boolean;
  baseCurrency: string;
  displayCurrency: string;
  formatMoney: (baseAmount: string | null) => string | null;
  storeName: string;
  href: (path: string) => string;
  /**
   * Host resolver for binding-served media storage keys (carousel slide
   * images arrive as keys, not media-map ids). Absent hosts — the editor
   * canvas — fall back to the raw key.
   */
  resolveMedia?: (storageKey: string) => string;
}

export interface SlotResult<T = unknown> {
  status: "ready" | "empty" | "unavailable" | "invalid";
  items: T[];
  reason?: string | null;
}

export type BlockComponent = (input: {
  props: Record<string, unknown>;
  data: Record<string, SlotResult | null | undefined>;
  ctx: BlockContext;
  /** Container blocks (Phase 4A): the rendered child blocks. */
  children?: ReactNode;
}) => ReactNode;

export interface BlockRegistryEntry {
  component: BlockComponent;
  manifest: BlockManifest;
}

export type BlockRegistry = Record<string, BlockRegistryEntry>;

export interface MediaMapEntry {
  url: string;
  variants?: Record<string, { url: string; width: number; height: number }>;
}

export type MediaMap = Record<number, MediaMapEntry>;

export interface BlockWarning {
  blockId: string;
  type: string;
  reason: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function walkValue(
  spec: FieldSpec,
  value: unknown,
  media: MediaMap | undefined,
): unknown {
  if (value === null || value === undefined) return value;
  switch (spec.kind) {
    case "richtext":
      return typeof value === "string" ? sanitizeRichText(value) : value;
    case "image": {
      if (!isPlainObject(value)) return value;
      const mediaId = value["media_id"];
      const entry = typeof mediaId === "number" ? media?.[mediaId] : undefined;
      return {
        ...value,
        url: entry?.url ?? null,
        variants: entry?.variants ?? {},
      };
    }
    case "array":
      return Array.isArray(value) && spec.items
        ? value.map((item) => walkValue(spec.items as FieldSpec, item, media))
        : value;
    case "object": {
      if (!isPlainObject(value) || !spec.fields) return value;
      const out: Record<string, unknown> = { ...value };
      for (const [name, sub] of Object.entries(spec.fields)) {
        if (name in out) out[name] = walkValue(sub, out[name], media);
      }
      return out;
    }
    default:
      return value;
  }
}

export interface BlockRendererProps {
  document: LayoutDocumentData | null;
  registry: BlockRegistry;
  ctx: BlockContext;
  resolved?: Record<string, Record<string, SlotResult | null | undefined>>;
  media?: MediaMap;
  onWarning?: (warning: BlockWarning) => void;
}

export function BlockRenderer({
  document,
  registry,
  ctx,
  resolved,
  media,
  onWarning,
}: BlockRendererProps): ReactNode {
  if (document === null) return null;

  // Container recursion (Phase 4A): a container's canonical children
  // render through this same path and arrive at the component as the
  // `children` input; flat documents take the exact pre-4A path.
  const renderBlock = (block: LayoutBlock): ReactNode | null => {
    const entry = registry[block.type];
    if (!entry) {
      onWarning?.({ blockId: block.id, type: block.type, reason: "unknown_block_type" });
      return null;
    }
    const schema = entry.manifest.schemas.find((s) => s.version === block.schemaVersion);
    if (!schema) {
      onWarning?.({ blockId: block.id, type: block.type, reason: "unknown_schema" });
      return null;
    }

    // Deep clone (props are canonical JSON) before sanitizing/enriching,
    // so the stored document object is never mutated.
    const props = JSON.parse(JSON.stringify(block.props)) as Record<string, unknown>;
    for (const [name, spec] of Object.entries(schema.fields)) {
      if (name in props) props[name] = walkValue(spec, props[name], media);
    }

    const data = resolved?.[block.id] ?? {};
    const Component = entry.component;

    let children: ReactNode = undefined;
    let componentProps = props;
    if (entry.manifest.container) {
      const { children: rawChildren, ...rest } = props;
      componentProps = rest;
      if (Array.isArray(rawChildren)) {
        children = rawChildren.map((child) => renderBlock(child as LayoutBlock));
      }
    }

    const element = createElement(Component, { key: block.id, props: componentProps, data, ctx, children });
    if (ctx.isEditing) {
      return createElement(
        InstrumentedBlock,
        { key: block.id, manifest: entry.manifest, blockId: block.id },
        element,
      );
    }
    return element;
  };

  const rendered: ReactNode[] = document.blocks.map((block) => renderBlock(block));
  return <>{rendered}</>;
}
