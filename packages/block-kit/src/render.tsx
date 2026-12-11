// BlockRenderer (plan §9.1): registry lookup, schema-version handling,
// rich-text sanitizing, media enrichment, unknown-type skip. One
// renderer serves the storefront (Step D) and the builder canvas +
// preview (Step C Task 4); the block components themselves come from
// @baxela/blocks.

import { createElement, useEffect, useRef, type ReactNode } from "react";
import type {
  BlockManifest,
  FieldSpec,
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

/**
 * Live-editing instrumentation (editor only, `ctx.isEditing`).
 *
 * The block renders inside a `data-block-id` wrapper and, after every
 * commit, each `liveEdit` selector's first match inside the wrapper
 * is stamped with `data-block-prop="<prop>"` for the canvas overlay
 * and inline editor (builder `src/editor/live/`).
 *
 * Why a post-render DOM pass rather than element-tree cloning: the
 * builder canvas renders block components through Puck, not through
 * BlockRenderer, and both paths produce composite elements whose
 * host output only exists after React renders them. Walking the
 * pre-render element tree cannot see through composites without
 * calling components as plain functions (a hooks hazard). The DOM
 * pass sees the real output in both paths, re-stamps on every commit
 * (Puck re-renders wipe unknown attributes only when it replaces the
 * node, and the no-deps effect re-runs), and never runs at all when
 * `isEditing` is false — storefront/preview output stays identical.
 */
export function stampLiveEditProps(root: ParentNode, liveEdit: Record<string, string>): void {
  for (const el of root.querySelectorAll("[data-block-prop]")) {
    el.removeAttribute("data-block-prop");
  }
  for (const [prop, selector] of Object.entries(liveEdit)) {
    let target: Element | null = null;
    try {
      target = root.querySelector(selector);
    } catch {
      target = null;
    }
    target?.setAttribute("data-block-prop", prop);
  }
}

export function InstrumentedBlock({
  manifest,
  blockId,
  children,
}: {
  manifest: BlockManifest;
  blockId: string;
  children?: ReactNode;
}): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const liveEdit = manifest.liveEdit;
  useEffect(() => {
    if (ref.current && liveEdit) stampLiveEditProps(ref.current, liveEdit);
  });
  return (
    <div data-block-id={blockId} ref={ref}>
      {children}
    </div>
  );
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

  const rendered: ReactNode[] = [];
  for (const block of document.blocks) {
    const entry = registry[block.type];
    if (!entry) {
      onWarning?.({ blockId: block.id, type: block.type, reason: "unknown_block_type" });
      continue;
    }
    const schema = entry.manifest.schemas.find((s) => s.version === block.schemaVersion);
    if (!schema) {
      onWarning?.({ blockId: block.id, type: block.type, reason: "unknown_schema" });
      continue;
    }

    // Deep clone (props are canonical JSON) before sanitizing/enriching,
    // so the stored document object is never mutated.
    const props = JSON.parse(JSON.stringify(block.props)) as Record<string, unknown>;
    for (const [name, spec] of Object.entries(schema.fields)) {
      if (name in props) props[name] = walkValue(spec, props[name], media);
    }

    const data = resolved?.[block.id] ?? {};
    const Component = entry.component;
    if (ctx.isEditing) {
      rendered.push(
        createElement(
          InstrumentedBlock,
          { key: block.id, manifest: entry.manifest, blockId: block.id },
          createElement(Component, { props, data, ctx }),
        ),
      );
    } else {
      rendered.push(createElement(Component, { key: block.id, props, data, ctx }));
    }
  }
  return <>{rendered}</>;
}
