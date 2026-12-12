"use client";

// Puck adapter (plan §3.2, §9.2): the single module converting
// between the canonical document and Puck data, building Puck field
// configs from the manifests, and wrapping each block for the canvas.
// (`.tsx` rather than the plan's `.ts` because the field adapters and
// canvas wrappers render JSX; the module boundary is unchanged.)

import { createContext, createElement, useContext, type ReactNode } from "react";
import type { Config, Field } from "@puckeditor/core";
import {
  sanitizeRichText,
  bindingManifests,
  InstrumentedBlock,
  resolveBreakpointProps,
  type BreakpointName,
  type BlockComponent,
  type BlockContext,
  type BlockManifest,
  type BlockRegistry,
  type FieldSpec,
  type LayoutBlock,
  type LayoutDocumentData,
  type MediaMap,
} from "@baxela/block-kit";
import { useCanvasBlockData } from "./canvas-context";
import { richTextToHtml } from "./richtext";

export const UNSUPPORTED_TYPE = "$unsupported";

export interface PuckContentItem {
  type: string;
  props: Record<string, unknown>;
}

export interface PuckDataLike {
  content: PuckContentItem[];
  root?: { props?: Record<string, unknown> };
  zones?: Record<string, PuckContentItem[]>;
}

export type PuckAbortReason = "zones" | "slot" | "unsupported";

export class PuckAdapterAbort extends Error {
  readonly reason: PuckAbortReason;
  readonly detail: string;

  constructor(reason: PuckAbortReason, detail: string) {
    super(`save aborted (${reason}): ${detail}`);
    this.name = "PuckAdapterAbort";
    this.reason = reason;
    this.detail = detail;
  }
}

export function newBlockId(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Document → Puck (§3.2): props spread, `id` last so a stray props.id
 * cannot override it. Unknown types become $unsupported placeholders.
 */
export function documentToPuck(
  document: LayoutDocumentData | null,
  registry: BlockRegistry,
): PuckDataLike {
  if (!document) return { content: [], root: { props: {} }, zones: {} };
  // Recursive (Phase 4A): a container's canonical children become
  // Puck slot items in its `children` prop (Puck-content shape).
  const convert = (block: LayoutBlock): PuckContentItem => {
    if (!(block.type in registry)) {
      return {
        type: UNSUPPORTED_TYPE,
        props: { id: block.id, originalType: block.type, originalProps: block.props },
      };
    }
    const entry = registry[block.type];
    const { children: rawChildren, ...rest } = block.props;
    const props: Record<string, unknown> = { ...rest, id: block.id };
    if (entry.manifest.container) {
      props["children"] = (Array.isArray(rawChildren) ? rawChildren : []).map((child) =>
        convert(child as LayoutBlock),
      );
    }
    return { type: block.type, props };
  };
  return {
    content: document.blocks.map(convert),
    root: { props: {} },
    zones: {},
  };
}

function currentSchemaVersion(manifest: BlockManifest): number {
  return manifest.schemas.reduce((max, s) => Math.max(max, s.version), manifest.schemas[0]?.version ?? 1);
}

function looksLikeSlotContent(value: unknown, depth = 0): boolean {
  if (depth > 6 || value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) {
    // A Puck slot prop is an array of component items carrying exactly
    // a `type` and `props`. No canonical field kind holds that shape
    // (array items are objects keyed by the manifest's own fields).
    return (
      value.length > 0 &&
      value.every(
        (item) =>
          isPlainObject(item) &&
          typeof item["type"] === "string" &&
          isPlainObject(item["props"]) &&
          Object.keys(item).every((k) => k === "type" || k === "props"),
      )
    );
  }
  return Object.values(value as Record<string, unknown>).some((v) => looksLikeSlotContent(v, depth + 1));
}

function convertRichTextDeep(
  spec: FieldSpec,
  value: unknown,
): unknown {
  if (value === null || value === undefined) return value;
  switch (spec.kind) {
    case "richtext":
      return richTextToHtml(value);
    case "array":
      return Array.isArray(value) && spec.items
        ? value.map((item) => convertRichTextDeep(spec.items as FieldSpec, item))
        : value;
    case "object": {
      if (!isPlainObject(value) || !spec.fields) return value;
      const out: Record<string, unknown> = { ...value };
      for (const [name, sub] of Object.entries(spec.fields)) {
        if (name in out) out[name] = convertRichTextDeep(sub, out[name]);
      }
      return out;
    }
    default:
      return value;
  }
}

/**
 * Puck text fields hold "" when cleared, but the canonical validator
 * requires 1+ characters for a present text/textarea/link value —
 * an untouched optional field must be absent, not empty. Required
 * fields are left alone so the validator still judges them.
 */
function pruneEmptyOptionalText(
  props: Record<string, unknown>,
  fields: Record<string, FieldSpec>,
): void {
  for (const [name, spec] of Object.entries(fields)) {
    if (spec.required) continue;
    if (
      (spec.kind === "text" || spec.kind === "textarea" || spec.kind === "link") &&
      props[name] === ""
    ) {
      delete props[name];
    }
  }
}

/**
 * Puck → document (§3.2): root dropped, props.id becomes the block id
 * (new one when absent), richtext JSON becomes canonical HTML, and
 * non-empty zones or non-container slot props abort the save;
 * container slot items (Phase 4A sections) convert recursively.
 */
export function puckToDocument(
  data: PuckDataLike,
  registry: BlockRegistry,
  idFactory: () => string = newBlockId,
): LayoutDocumentData {
  const zones = data.zones ?? {};
  const nonEmptyZone = Object.entries(zones).find(([, items]) => items.length > 0);
  if (nonEmptyZone) {
    throw new PuckAdapterAbort("zones", `zone "${nonEmptyZone[0]}" holds ${nonEmptyZone[1].length} block(s)`);
  }

  const collectUnsupported = (items: PuckContentItem[], out: string[]): void => {
    for (const item of items) {
      if (item.type === UNSUPPORTED_TYPE) {
        out.push(String(item.props["originalType"] ?? item.type));
      }
      const children = item.props["children"];
      if (Array.isArray(children)) {
        collectUnsupported(children as PuckContentItem[], out);
      }
    }
  };
  const unsupported: string[] = [];
  collectUnsupported(data.content, unsupported);
  if (unsupported.length > 0) {
    throw new PuckAdapterAbort(
      "unsupported",
      `document still contains unsupported block(s): ${unsupported.join(", ")}. Delete them to save.`,
    );
  }

  // Recursive (Phase 4A): a container's slot items convert back to
  // canonical child blocks; every other slot-shaped prop still aborts.
  const convertItem = (item: PuckContentItem, depth: number): LayoutBlock => {
    if (depth > 4) {
      throw new PuckAdapterAbort("slot", "blocks are nested too deeply");
    }
    const entry = registry[item.type];
    if (!entry) {
      throw new PuckAdapterAbort("unsupported", `unknown block type "${item.type}". Delete it to save.`);
    }
    const manifest = entry.manifest;
    const isContainer = !!manifest.container;
    const { id: rawId, ...rest } = item.props;
    delete rest.puck;
    delete rest.editMode;
    if (!isContainer) {
      for (const [name, value] of Object.entries(rest)) {
        if (looksLikeSlotContent(value)) {
          throw new PuckAdapterAbort("slot", `prop "${name}" of ${item.type} holds slot content`);
        }
      }
    }
    const schema = manifest.schemas.find((s) => s.version === currentSchemaVersion(manifest)) ?? manifest.schemas[0];
    const props: Record<string, unknown> = { ...rest };
    if (schema) {
      for (const [name, spec] of Object.entries(schema.fields)) {
        if (name in props && !(isContainer && name === "children")) {
          props[name] = convertRichTextDeep(spec, props[name]);
        }
      }
      pruneEmptyOptionalText(props, schema.fields);
    }
    if (isContainer) {
      const rawChildren = Array.isArray(rest["children"]) ? (rest["children"] as PuckContentItem[]) : [];
      props["children"] = rawChildren.map((child) => convertItem(child, depth + 1));
    }
    return {
      id: typeof rawId === "string" && rawId !== "" ? rawId : idFactory(),
      type: item.type,
      schemaVersion: schema?.version ?? 1,
      props,
    };
  };

  return { version: 1, blocks: data.content.map((item) => convertItem(item, 0)) };
}

// ---------------------------------------------------------------------------
// Default props (§3.2 component declaration)
// ---------------------------------------------------------------------------

export function defaultValueFor(spec: FieldSpec): unknown {
  if (spec.default !== undefined) return spec.default;
  switch (spec.kind) {
    case "text":
    case "textarea":
    case "link":
      return "";
    case "richtext":
      return "<p></p>";
    case "number":
      return spec.min ?? 0;
    case "boolean":
      return false;
    case "select":
    case "radio":
      return spec.options?.[0] ?? "";
    case "color":
      // Unset, not black: an optional color field (section background)
      // must stay absent until the merchant picks one.
      return undefined;
    case "image":
      return null;
    case "array":
      return [];
    case "object": {
      const out: Record<string, unknown> = {};
      for (const [name, sub] of Object.entries(spec.fields ?? {})) {
        out[name] = defaultValueFor(sub);
      }
      return out;
    }
    default:
      return null;
  }
}

export function defaultPropsFor(manifest: BlockManifest): Record<string, unknown> {
  const schema = manifest.schemas[manifest.schemas.length - 1];
  const out: Record<string, unknown> = {};
  if (!schema) return out;
  for (const [name, spec] of Object.entries(schema.fields)) {
    out[name] = defaultValueFor(spec);
  }
  // Unbound slots are null (§3.4).
  for (const slot of Object.keys(manifest.bindings ?? {})) {
    out[slot] = null;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Binding slot defaults (§3.4 query manifests)
// ---------------------------------------------------------------------------

export function defaultBindingQuery(provider: string): Record<string, unknown> | null {
  const manifest = (bindingManifests as unknown as Record<string, { query?: Record<string, {
    type: string; options?: string[]; nullable?: boolean; nullableUnlessPick?: string; min?: number;
  }> }>)[provider];
  if (!manifest?.query) return null;
  const out: Record<string, unknown> = {};
  for (const [key, spec] of Object.entries(manifest.query)) {
    if (spec.type === "boolean") out[key] = false;
    else if (spec.type === "integer") {
      if (key === "limit") out[key] = 8;
      else if (spec.nullable || spec.nullableUnlessPick !== undefined) out[key] = null;
      else out[key] = spec.min ?? 1;
    } else if (spec.type === "string") {
      out[key] = spec.options?.[0] ?? (spec.nullable ? null : "");
    }
  }
  return out;
}

export function defaultBindingValue(allowedProviders: string[]): { provider: string; query: Record<string, unknown> } | null {
  const provider = allowedProviders[0];
  if (!provider) return null;
  const query = defaultBindingQuery(provider);
  return query ? { provider, query } : null;
}

// ---------------------------------------------------------------------------
// Field adapters (§3.2 table — explicit, none assumed built-in)
// ---------------------------------------------------------------------------

export interface MediaPickResult {
  media_id: number;
  alt: string;
  url: string | null;
  variants?: Record<string, { url: string; width: number; height: number }>;
}

export interface FieldAdapterDeps {
  /** Opens the editor's media picker (§3.7 capability table). */
  openMediaPicker: (onPick: (item: MediaPickResult) => void) => void;
  validateLink?: (value: string) => boolean;
}

function labelFor(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
}

export function fieldToPuckField(
  name: string,
  spec: FieldSpec,
  deps: FieldAdapterDeps,
): Field {
  const label = labelFor(name);
  switch (spec.kind) {
    case "text":
      return { type: "text", label } as Field;
    case "textarea":
      return { type: "textarea", label } as Field;
    case "richtext":
      // contentEditable stays off in the canvas: with it on, Puck
      // hands the block a React element (the inline editor) instead
      // of the stored value. Editing happens in this sidebar field;
      // the canvas receives the canonical HTML string.
      return {
        type: "richtext",
        label,
        contentEditable: false,
        options: { heading: { levels: [2, 3, 4] } },
      } as Field;
    case "number":
      return { type: "number", label, min: spec.min, max: spec.max } as Field;
    case "boolean":
      // Spike-verified (§Step 0.1): Puck's checkbox bound to a boolean
      // value round-trips as a boolean; the typed options list would
      // switch it to array-of-selected-values semantics.
      return { type: "checkbox", label } as unknown as Field;
    case "select":
      return {
        type: "select",
        label,
        options: (spec.options ?? []).map((value) => ({ label: value, value })),
      } as Field;
    case "radio":
      return {
        type: "radio",
        label,
        options: (spec.options ?? []).map((value) => ({ label: value, value })),
      } as Field;
    case "color":
      return {
        type: "custom",
        label,
        render: ({ value, onChange }: { value: string | null | undefined; onChange: (v: string) => void }) =>
          createElement("input", {
            type: "color",
            value: value ?? "#000000",
            onChange: (e: { target: { value: string } }) => onChange(e.target.value),
            style: { width: "100%", height: 36 },
          }),
      } as unknown as Field;
    case "link":
      return {
        type: "custom",
        label,
        render: ({ value, onChange }: { value: string | null | undefined; onChange: (v: string) => void }) => {
          const text = value ?? "";
          const valid = text === "" || !deps.validateLink || deps.validateLink(text);
          return createElement(
            "div",
            null,
            createElement("input", {
              type: "text",
              value: text,
              placeholder: "/products or https://…",
              onChange: (e: { target: { value: string } }) => onChange(e.target.value),
              style: { width: "100%" },
            }),
            !valid
              ? createElement("p", { style: { color: "#b91c1c", fontSize: 12, marginTop: 4 } }, "Not a valid link.")
              : null,
          );
        },
      } as unknown as Field;
    case "image":
      return {
        type: "custom",
        label,
        render: ({
          value,
          onChange,
        }: {
          value: { media_id: number; alt: string } | null | undefined;
          onChange: (v: { media_id: number; alt: string } | null) => void;
        }) =>
          createElement(
            "div",
            null,
            createElement(
              "button",
              {
                type: "button",
                onClick: () =>
                  deps.openMediaPicker((item) =>
                    onChange({ media_id: item.media_id, alt: item.alt }),
                  ),
              },
              value ? `Change image (media ${value.media_id})` : "Choose image",
            ),
            value?.alt
              ? createElement("span", { style: { marginLeft: 8 } }, value.alt)
              : null,
            value
              ? createElement(
                  "button",
                  { type: "button", style: { marginLeft: 8 }, onClick: () => onChange(null) },
                  "Remove",
                )
              : null,
          ),
      } as unknown as Field;
    case "array":
      return {
        type: "array",
        label,
        min: spec.minItems ?? 0,
        max: spec.maxItems ?? 50,
        arrayFields: spec.items
          ? fieldsToPuckFields(spec.items.kind === "object" && spec.items.fields ? spec.items.fields : { item: spec.items }, deps)
          : {},
        defaultItemProps: spec.items ? defaultValueFor(spec.items) : undefined,
      } as unknown as Field;
    case "object":
      return {
        type: "object",
        label,
        objectFields: fieldsToPuckFields(spec.fields ?? {}, deps),
      } as unknown as Field;
    default:
      return { type: "text", label } as Field;
  }
}

export function fieldsToPuckFields(
  fields: Record<string, FieldSpec>,
  deps: FieldAdapterDeps,
): Record<string, Field> {
  const out: Record<string, Field> = {};
  for (const [name, spec] of Object.entries(fields)) {
    out[name] = fieldToPuckField(name, spec, deps);
  }
  return out;
}

/**
 * Binding slot field (§3.4): a custom field whose value is the slot's
 * `{ provider, query }` or null. The provider is chosen from the
 * manifest's allowed list; query inputs come from the provider's
 * canonical query spec. No URL or raw query is ever named.
 */
export function bindingSlotField(
  slot: string,
  allowedProviders: string[],
): Field {
  const label = labelFor(slot);
  return {
    type: "custom",
    label,
    render: ({
      value,
      onChange,
    }: {
      value: { provider: string; query: Record<string, unknown> } | null | undefined;
      onChange: (v: { provider: string; query: Record<string, unknown> } | null) => void;
    }) => {
      const provider = value?.provider ?? "";
      const query = value?.query ?? {};
      const spec = provider
        ? (bindingManifests as Record<string, { query?: Record<string, Record<string, unknown>> }>)[provider]?.query
        : undefined;

      const providerSelect = createElement(
        "select",
        {
          value: provider,
          onChange: (e: { target: { value: string } }) => {
            const next = e.target.value;
            if (next === "") {
              onChange(null);
              return;
            }
            onChange(defaultBindingValue([next]) ?? { provider: next, query: {} });
          },
          style: { width: "100%" },
        },
        createElement("option", { value: "" }, "Unbound"),
        ...allowedProviders.map((p) => createElement("option", { key: p, value: p }, p)),
      );

      const queryInputs = spec
        ? Object.entries(spec).map(([key, keySpec]) => {
            const current = query[key];
            const setKey = (next: unknown) => onChange({ provider, query: { ...query, [key]: next } });
            if (keySpec["type"] === "boolean") {
              return createElement(
                "label",
                { key, style: { display: "flex", gap: 8, alignItems: "center", marginTop: 6 } },
                createElement("input", {
                  type: "checkbox",
                  checked: current === true,
                  onChange: (e: { target: { checked: boolean } }) => setKey(e.target.checked),
                }),
                key,
              );
            }
            if (keySpec["type"] === "integer") {
              return createElement(
                "div",
                { key, style: { marginTop: 6 } },
                createElement("label", null, key),
                createElement("input", {
                  type: "number",
                  value: current === null || current === undefined ? "" : String(current),
                  placeholder: "null",
                  onChange: (e: { target: { value: string } }) => {
                    const raw = e.target.value;
                    setKey(raw === "" ? null : Number(raw));
                  },
                  style: { width: "100%" },
                }),
              );
            }
            const options = keySpec["options"] as string[] | undefined;
            if (options) {
              return createElement(
                "div",
                { key, style: { marginTop: 6 } },
                createElement("label", null, key),
                createElement(
                  "select",
                  {
                    value: typeof current === "string" ? current : "",
                    onChange: (e: { target: { value: string } }) => setKey(e.target.value),
                    style: { width: "100%" },
                  },
                  ...options.map((o) => createElement("option", { key: o, value: o }, o)),
                ),
              );
            }
            return createElement(
              "div",
              { key, style: { marginTop: 6 } },
              createElement("label", null, key),
              createElement("input", {
                type: "text",
                value: typeof current === "string" ? current : "",
                placeholder: "null",
                onChange: (e: { target: { value: string } }) => {
                  const raw = e.target.value;
                  setKey(raw === "" ? null : raw);
                },
                style: { width: "100%" },
              }),
            );
          })
        : [];

      return createElement("div", null, providerSelect, ...queryInputs);
    },
  } as unknown as Field;
}

// ---------------------------------------------------------------------------
// Canvas wrapper (§9.2): strips id/puck/editMode, feeds resolved data,
// sanitizes rich text and enriches images exactly like the renderer.
// ---------------------------------------------------------------------------

const MediaMapContext = createContext<MediaMap>({});

/**
 * Canonical richtext HTML by `${blockId}.${fieldPath}`, fed by the
 * editor shell from Puck's change data (richtext values there are
 * HTML strings — the publish shape). The canvas render prop for a
 * richtext field is a React element, not the value, so the wrapper
 * resolves the HTML from here (plan §3.2 adapter duty).
 */
const RichTextHtmlContext = createContext<Record<string, string>>({});

export function CanvasRichTextProvider({
  htmlByPath,
  children,
}: {
  htmlByPath: Record<string, string>;
  children: ReactNode;
}) {
  return <RichTextHtmlContext.Provider value={htmlByPath}>{children}</RichTextHtmlContext.Provider>;
}

/** Collects richtext HTML strings from Puck-shaped content items. */
export function richTextHtmlByBlockPath(
  content: Array<{ type: string; props: Record<string, unknown> }>,
  registry: BlockRegistry,
): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (spec: FieldSpec, value: unknown, path: string): void => {
    if (value === null || value === undefined) return;
    if (spec.kind === "richtext") {
      if (typeof value === "string") out[path] = value;
      return;
    }
    if (spec.kind === "array" && Array.isArray(value) && spec.items) {
      value.forEach((item, index) => walk(spec.items as FieldSpec, item, `${path}.${index}`));
      return;
    }
    if (spec.kind === "object" && isPlainObject(value) && spec.fields) {
      for (const [name, sub] of Object.entries(spec.fields)) {
        if (name in value) walk(sub, value[name], `${path}.${name}`);
      }
    }
  };
  const walkItem = (item: { type: string; props: Record<string, unknown> }): void => {
    const entry = registry[item.type];
    const id = item.props["id"];
    if (!entry || typeof id !== "string") return;
    const schema = entry.manifest.schemas[entry.manifest.schemas.length - 1];
    if (schema) {
      for (const [name, spec] of Object.entries(schema.fields)) {
        if (entry.manifest.container && name === "children") continue;
        if (name in item.props) walk(spec, item.props[name], `${id}.${name}`);
      }
    }
    if (entry.manifest.container && Array.isArray(item.props["children"])) {
      for (const child of item.props["children"] as Array<{ type: string; props: Record<string, unknown> }>) {
        walkItem(child);
      }
    }
  };
  for (const item of content) walkItem(item);
  return out;
}

export function CanvasMediaProvider({
  media,
  children,
}: {
  media: MediaMap;
  children: ReactNode;
}) {
  return <MediaMapContext.Provider value={media}>{children}</MediaMapContext.Provider>;
}

function canvasWalkValue(
  spec: FieldSpec,
  value: unknown,
  media: MediaMap,
  richTextHtml: Record<string, string>,
  blockId: string,
  path: string,
): unknown {
  if (value === null || value === undefined) return value;
  switch (spec.kind) {
    case "richtext": {
      if (typeof value === "string") return sanitizeRichText(value);
      if (isPlainObject(value) && typeof value["type"] === "string" && !("$$typeof" in value)) {
        return sanitizeRichText(richTextToHtml(value));
      }
      // React element (Puck's inline editor) or any other shape:
      // resolve the canonical HTML the shell tracks by block+field.
      return sanitizeRichText(richTextHtml[`${blockId}.${path}`] ?? "");
    }
    case "image": {
      if (!isPlainObject(value)) return value;
      const mediaId = value["media_id"];
      const entry = typeof mediaId === "number" ? media[mediaId] : undefined;
      return { ...value, url: entry?.url ?? null, variants: entry?.variants ?? {} };
    }
    case "array":
      return Array.isArray(value) && spec.items
        ? value.map((item, index) =>
            canvasWalkValue(spec.items as FieldSpec, item, media, richTextHtml, blockId, `${path}.${index}`),
          )
        : value;
    case "object": {
      if (!isPlainObject(value) || !spec.fields) return value;
      const out: Record<string, unknown> = { ...value };
      for (const [name, sub] of Object.entries(spec.fields)) {
        if (name in out) {
          out[name] = canvasWalkValue(sub, out[name], media, richTextHtml, blockId, `${path}.${name}`);
        }
      }
      return out;
    }
    default:
      return value;
  }
}

/** Active breakpoint for canvas resolution (Phase 4B); null = base. */
export const BreakpointContext = createContext<BreakpointName | null>(null);

/**
 * Merged display view for the fields panel: canonical props with the
 * active breakpoint's overrides applied (recursive through slots).
 */
export function applyBreakpointView(
  data: PuckDataLike,
  registry: BlockRegistry,
  breakpoint: BreakpointName,
): PuckDataLike {
  const mapItem = (item: PuckContentItem): PuckContentItem => {
    const entry = registry[item.type];
    if (!entry) return item;
    const props = resolveBreakpointProps(item.props, entry.manifest, breakpoint);
    if (entry.manifest.container && Array.isArray(item.props["children"])) {
      props["children"] = (item.props["children"] as PuckContentItem[]).map(mapItem);
    }
    return { ...item, props };
  };
  return { ...data, content: data.content.map(mapItem) };
}

/**
 * Reverse of applyBreakpointView: writes whitelisted edits made in the
 * merged view back into `_breakpoints[bp]`, restoring base values in
 * the canonical props. Non-whitelisted edits flow through as base.
 */
export function extractBreakpointOverrides(
  display: PuckDataLike,
  canonical: PuckDataLike,
  registry: BlockRegistry,
  breakpoint: BreakpointName,
): PuckDataLike {
  const mergeItem = (disp: PuckContentItem, canon: PuckContentItem): PuckContentItem => {
    const entry = registry[disp.type];
    if (!entry) return disp;
    const manifest = entry.manifest;
    const whitelist = ["hidden", ...(manifest.breakpointProps ?? [])];
    const outProps: Record<string, unknown> = { ...canon.props };
    const canonOverrides =
      (typeof canon.props["_breakpoints"] === "object" && canon.props["_breakpoints"] !== null
        ? { ...(canon.props["_breakpoints"] as Record<string, Record<string, unknown>>) }
        : {}) as Record<string, Record<string, unknown>>;
    const overrides: Record<string, unknown> = { ...(canonOverrides[breakpoint] ?? {}) };
    for (const prop of whitelist) {
      const displayVal = disp.props[prop];
      const baseVal = canon.props[prop];
      if (JSON.stringify(displayVal) === JSON.stringify(baseVal)) {
        delete overrides[prop];
      } else {
        overrides[prop] = displayVal;
      }
      if (baseVal === undefined) delete outProps[prop];
      else outProps[prop] = baseVal;
    }
    for (const [key, value] of Object.entries(disp.props)) {
      if (key === "id" || key === "_breakpoints" || whitelist.includes(key)) continue;
      if (key === "children" && manifest.container) continue;
      outProps[key] = value;
    }
    for (const key of Object.keys(canon.props)) {
      if (key === "id" || key === "_breakpoints" || whitelist.includes(key)) continue;
      if (!(key in disp.props)) delete outProps[key];
    }
    if (Object.keys(overrides).length > 0) {
      canonOverrides[breakpoint] = overrides;
      outProps["_breakpoints"] = canonOverrides;
    } else {
      delete canonOverrides[breakpoint];
      if (Object.keys(canonOverrides).length > 0) outProps["_breakpoints"] = canonOverrides;
      else delete outProps["_breakpoints"];
    }
    if (manifest.container) {
      const dispChildren = Array.isArray(disp.props["children"])
        ? (disp.props["children"] as PuckContentItem[])
        : [];
      const canonChildren = Array.isArray(canon.props["children"])
        ? (canon.props["children"] as PuckContentItem[])
        : [];
      outProps["children"] = dispChildren.map((child, i) =>
        mergeItem(child, canonChildren[i] ?? child),
      );
    }
    return { ...disp, props: outProps };
  };
  return {
    ...display,
    content: display.content.map((item, i) => mergeItem(item, canonical.content[i] ?? item)),
    zones: canonical.zones ?? display.zones,
  };
}

export function createCanvasComponent(
  manifest: BlockManifest,
  Block: BlockComponent,
  ctx: BlockContext,
) {
  const schema = manifest.schemas[manifest.schemas.length - 1];

  function CanvasBlock(allProps: Record<string, unknown>) {
    const { id, puck: _puckFlag, editMode: _editModeFlag, children: slotChildren, ...fieldProps } = allProps;
    void _puckFlag;
    void _editModeFlag;
    const data = useCanvasBlockData(typeof id === "string" ? id : "");
    const media = useContext(MediaMapContext);
    const richTextHtml = useContext(RichTextHtmlContext);
    const breakpoint = useContext(BreakpointContext);
    const props: Record<string, unknown> = resolveBreakpointProps(
      { ...fieldProps },
      manifest,
      breakpoint,
    );
    if (schema) {
      for (const [name, spec] of Object.entries(schema.fields)) {
        if (name in props) {
          props[name] = canvasWalkValue(
            spec,
            props[name],
            media,
            richTextHtml,
            typeof id === "string" ? id : "",
            name,
          );
        }
      }
    }
    // Puck slots arrive as a Slot component; materialize it so the
    // block component receives a plain ReactNode (storefront parity).
    const slotNode =
      typeof slotChildren === "function"
        ? createElement(slotChildren as never)
        : slotChildren;
    const element = createElement(Block as never, { props, data, ctx, children: slotNode } as never);
    // Live-editing instrumentation (2A): the canvas renders blocks
    // directly (not via BlockRenderer), so stamp the same
    // data-block-id / data-block-prop attributes here. The overlay
    // (src/editor/live/) reads them; Puck's own data-puck-component
    // wrapper stays the drag/selection surface.
    const instrumented = ctx.isEditing
      ? createElement(
          InstrumentedBlock,
          { manifest, blockId: typeof id === "string" ? id : "" },
          element,
        )
      : element;
    // Hidden at the active breakpoint: collapse in canvas (the block
    // stays selectable via outline; storefront uses CSS instead).
    if (props["hidden"] === true) {
      return createElement("div", { style: { display: "none" } }, instrumented);
    }
    return instrumented;
  }

  return CanvasBlock;
}

function UnsupportedBlock({ originalType, originalProps }: Record<string, unknown>) {
  return createElement(
    "div",
    {
      style: {
        border: "2px dashed #b91c1c",
        padding: 16,
        color: "#b91c1c",
        borderRadius: 8,
      },
    },
    `Unsupported block: ${String(originalType ?? "unknown")}`,
    createElement(
      "p",
      null,
      "This block type is not available in the editor. Delete it before saving.",
    ),
    originalProps !== undefined
      ? createElement("pre", { style: { fontSize: 11, overflow: "auto" } }, JSON.stringify(originalProps))
      : null,
  );
}

// ---------------------------------------------------------------------------
// Puck config assembly (§3.2 components + §9.2 canvas wrappers)
// ---------------------------------------------------------------------------

export interface PuckConfigDeps {
  ctx: BlockContext;
  openMediaPicker: FieldAdapterDeps["openMediaPicker"];
  validateLink?: (value: string) => boolean;
}

export function buildPuckConfig(registry: BlockRegistry, deps: PuckConfigDeps): Config {
  const components: Record<string, unknown> = {};
  for (const [type, entry] of Object.entries(registry)) {
    const manifest = entry.manifest;
    const schema = manifest.schemas[manifest.schemas.length - 1];
    const fields: Record<string, Field> = {};
    if (schema) {
      for (const [name, spec] of Object.entries(schema.fields)) {
        if (manifest.container && name === "children") continue;
        fields[name] = fieldToPuckField(name, spec, deps);
      }
    }
    if (manifest.container) {
      // Phase 4A: children ride a Puck slot; sections may not nest and
      // the unsupported placeholder is not insertable content.
      fields["children"] = {
        type: "slot",
        allow: Object.keys(registry).filter((t) => t !== "section"),
      } as Field;
    }
    for (const [slot, allowed] of Object.entries(manifest.bindings ?? {})) {
      fields[slot] = bindingSlotField(slot, allowed as string[]);
    }
    components[type] = {
      label: manifest.label ?? type,
      fields,
      defaultProps: defaultPropsFor(manifest),
      render: createCanvasComponent(manifest, entry.component, deps.ctx),
    };
  }
  components[UNSUPPORTED_TYPE] = {
    label: "Unsupported block",
    fields: {
      originalType: { type: "text", label: "Original type" },
    },
    defaultProps: { originalType: "" },
    render: UnsupportedBlock,
  };
  return { components } as unknown as Config;
}
