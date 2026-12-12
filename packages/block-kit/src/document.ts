// Canonical block document + validation (plan §3.1, §3.5).
//
// The validator below is a faithful port of the PHP side
// (Modules\Builder\app\Layout\DocumentValidator): same rules, same
// error codes, same order. Both sides must reach the same verdict on
// every fixture in contracts/fixtures/documents/ (V1–V29) — the parity
// suites on each side assert exactly that.

import { z } from "zod";
import { validateBindingQuery } from "./bindings";
import { blockManifests as generatedBlockManifests } from "./generated/manifests";
import { isValidLink, validateRichText } from "./sanitize";

export interface FieldSpec {
  kind: string;
  role?: string;
  required?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
  integer?: boolean;
  options?: string[];
  minItems?: number;
  maxItems?: number;
  items?: FieldSpec;
  fields?: Record<string, FieldSpec>;
  default?: unknown;
}

export interface BlockSchemaVersion {
  version: number;
  fields: Record<string, FieldSpec>;
}

export interface BlockManifest {
  type: string;
  label?: string;
  category?: string;
  contractVersion?: number;
  schemas: BlockSchemaVersion[];
  bindings?: Record<string, string[]>;
  /**
   * Live-editing bindings (editor only): prop name → CSS selector for
   * the single element inside the block's rendered output that shows
   * the prop's value. Declared only where the mapping is unambiguous;
   * the editor stamps `data-block-prop` on the matched element while
   * `ctx.isEditing` (see render.tsx). Absent on the storefront path.
   */
  liveEdit?: Record<string, string>;
  /**
   * Container blocks (Phase 4A, e.g. section): `props.children` holds
   * canonical child blocks (one nesting level — children are leaves,
   * sections live at the root only). Everything else is a leaf.
   */
  container?: boolean;
  /**
   * Breakpoint-overridable props (Phase 4B): the whitelist a block's
   * `props._breakpoints.<bp>` entries may override. `hidden` is
   * overridable on every block without listing. Absent = hidden-only.
   */
  breakpointProps?: string[];
}

/** Responsive breakpoints (Phase 4B) — the one place thresholds live.
 *  Aligned with Puck's stock viewport widths (small 768 / medium
 *  1024) so the editor's viewport buttons land in the buckets. */
export type BreakpointName = "mobile" | "tablet";

export const BREAKPOINT_MAX_WIDTHS: Record<BreakpointName, number> = {
  mobile: 768,
  tablet: 1024,
};

export function breakpointForWidth(width: number | "100%"): BreakpointName | null {
  if (typeof width !== "number") return null;
  if (width <= BREAKPOINT_MAX_WIDTHS.mobile) return "mobile";
  if (width <= BREAKPOINT_MAX_WIDTHS.tablet) return "tablet";
  return null;
}

/** Spacing scale shared by section rendering and breakpoint CSS. */
export const BREAKPOINT_SPACING: Record<string, string> = {
  none: "0",
  sm: "1rem",
  md: "2rem",
  lg: "3rem",
  xl: "4rem",
};

/**
 * Merge a block's `_breakpoints` overrides for one breakpoint into a
 * plain props object (canvas resolution). Only whitelisted props
 * (`hidden` always) apply; `_breakpoints` itself never leaks through.
 */
export function resolveBreakpointProps(
  props: Record<string, unknown>,
  manifest: BlockManifest,
  breakpoint: BreakpointName | null,
): Record<string, unknown> {
  const { _breakpoints: raw, ...rest } = props;
  if (!breakpoint || !isPlainObject(raw)) return rest;
  const overrides = raw[breakpoint];
  if (!isPlainObject(overrides)) return rest;
  const out = { ...rest };
  for (const [prop, value] of Object.entries(overrides)) {
    if (prop === "hidden" || manifest.breakpointProps?.includes(prop)) {
      out[prop] = value;
    }
  }
  return out;
}

export type ManifestSet = Record<string, BlockManifest>;

export interface LayoutBlock {
  id: string;
  type: string;
  schemaVersion: number;
  props: Record<string, unknown>;
}

export interface LayoutDocumentData {
  version: 1;
  blocks: LayoutBlock[];
}

export type ParseResult =
  | { success: true; document: LayoutDocumentData }
  | { success: false; errors: string[] };

export const MAX_SAFE_INTEGER = 9007199254740991;
const MAX_BLOCKS = 300;
const MAX_DOCUMENT_BYTES = 1048576;
const MAX_PROPS_BYTES = 65536;
const MAX_BOUND_SLOTS = 50;
const MAX_BINDING_SOURCES = 12;
const MAX_MEDIA_REFERENCES = 100;
const RESERVED_KEYS = ["id", "puck", "editMode", "children"];
const BLOCK_ID_RE = /^[A-Za-z0-9_-]+$/;
const BLOCK_TYPE_RE = /^[a-z0-9][a-z0-9-]*$/;
const COLOR_RE = /^#[0-9a-f]{6}$/;
const TEXT_CONTROL_RE = /[\r\n\u0000-\u001f\u007f]/u;
const TEXTAREA_CONTROL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;

export const defaultManifests: ManifestSet = generatedBlockManifests as unknown as ManifestSet;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function codePointLength(value: string): number {
  return [...value].length;
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function intValue(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (!Number.isInteger(value)) return null;
  if (Math.abs(value) > MAX_SAFE_INTEGER) return null;
  return value;
}

function renderScalar(value: unknown): string {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? String(value)
    : "";
}

interface Ctx {
  codes: string[];
  boundSlots: number;
  sources: Set<string>;
  mediaCount: number;
}

function schemaFor(manifest: BlockManifest, version: unknown): BlockSchemaVersion | null {
  const int = intValue(version);
  if (int === null) return null;
  return manifest.schemas.find((s) => s.version === int) ?? null;
}

function validateNumber(spec: FieldSpec, value: unknown, path: string, ctx: Ctx): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    ctx.codes.push(`props.type:${path}`);
    return;
  }
  if (Math.abs(value) > MAX_SAFE_INTEGER) {
    ctx.codes.push(`props.rule:${path}`);
    return;
  }
  if (spec.integer && !Number.isInteger(value)) {
    ctx.codes.push(`props.rule:${path}`);
    return;
  }
  if ((spec.min !== undefined && value < spec.min) || (spec.max !== undefined && value > spec.max)) {
    ctx.codes.push(`props.rule:${path}`);
  }
}

function validateImage(value: unknown, path: string, ctx: Ctx): void {
  if (!isPlainObject(value)) {
    ctx.codes.push(`props.type:${path}`);
    return;
  }
  ctx.mediaCount++;
  for (const key of Object.keys(value)) {
    if (key !== "media_id" && key !== "alt") {
      ctx.codes.push(`props.unknown_field:${path}.${key}`);
    }
  }
  if (!("media_id" in value)) ctx.codes.push(`props.missing_field:${path}.media_id`);
  if (!("alt" in value)) ctx.codes.push(`props.missing_field:${path}.alt`);
  if ("media_id" in value) {
    const int = intValue(value["media_id"]);
    if (int === null) ctx.codes.push("props.type:media_id");
    else if (int < 1 || int > MAX_SAFE_INTEGER) ctx.codes.push("props.rule:media_id");
  }
  if ("alt" in value) {
    if (typeof value["alt"] !== "string") ctx.codes.push("props.type:alt");
    else if (codePointLength(value["alt"]) > 500) ctx.codes.push("props.rule:alt");
  }
}

function validateValue(spec: FieldSpec, value: unknown, path: string, ctx: Ctx): void {
  switch (spec.kind) {
    case "text":
      if (typeof value !== "string") ctx.codes.push(`props.type:${path}`);
      else if (
        codePointLength(value) < 1 ||
        codePointLength(value) > (spec.maxLength ?? 500) ||
        TEXT_CONTROL_RE.test(value)
      )
        ctx.codes.push(`props.rule:${path}`);
      break;
    case "textarea":
      if (typeof value !== "string") ctx.codes.push(`props.type:${path}`);
      else if (
        codePointLength(value) > (spec.maxLength ?? 5000) ||
        TEXTAREA_CONTROL_RE.test(value)
      )
        ctx.codes.push(`props.rule:${path}`);
      break;
    case "richtext":
      if (typeof value !== "string") ctx.codes.push(`props.type:${path}`);
      else ctx.codes.push(...validateRichText(value));
      break;
    case "number":
      validateNumber(spec, value, path, ctx);
      break;
    case "boolean":
      if (typeof value !== "boolean") ctx.codes.push(`props.type:${path}`);
      break;
    case "select":
    case "radio":
      if (typeof value !== "string") ctx.codes.push(`props.type:${path}`);
      else if (spec.options && !spec.options.includes(value)) ctx.codes.push(`props.rule:${path}`);
      break;
    case "color":
      if (typeof value !== "string") ctx.codes.push(`props.type:${path}`);
      else if (!COLOR_RE.test(value)) ctx.codes.push(`props.rule:${path}`);
      break;
    case "link":
      if (typeof value !== "string") ctx.codes.push(`props.type:${path}`);
      else if (codePointLength(value) > (spec.maxLength ?? 2048) || !isValidLink(value))
        ctx.codes.push(`props.rule:${path}`);
      break;
    case "image":
      validateImage(value, path, ctx);
      break;
    case "array": {
      if (!Array.isArray(value)) {
        ctx.codes.push(`props.type:${path}`);
        break;
      }
      if (value.length < (spec.minItems ?? 0) || value.length > (spec.maxItems ?? 50)) {
        ctx.codes.push(`props.rule:${path}`);
      }
      if (spec.items) {
        for (const item of value) validateValue(spec.items, item, path, ctx);
      }
      break;
    }
    case "object": {
      if (!isPlainObject(value)) {
        ctx.codes.push(`props.type:${path}`);
        break;
      }
      const subFields = spec.fields ?? {};
      for (const key of Object.keys(value)) {
        if (!(key in subFields)) ctx.codes.push(`props.unknown_field:${path}.${key}`);
      }
      for (const [name, subSpec] of Object.entries(subFields)) {
        if (!(name in value) || value[name] === null) {
          if (subSpec.required) ctx.codes.push(`props.missing_field:${path}.${name}`);
          continue;
        }
        validateValue(subSpec, value[name], `${path}.${name}`, ctx);
      }
      break;
    }
    default:
      ctx.codes.push(`props.type:${path}`);
  }
}

function validateProps(
  props: Record<string, unknown>,
  manifest: BlockManifest,
  schema: BlockSchemaVersion,
  ctx: Ctx,
): void {
  for (const reserved of RESERVED_KEYS) {
    // A container's declared `children` field is the nesting carrier,
    // not the reserved key of the same name (Phase 4A).
    if (reserved === "children" && manifest.container) continue;
    if (reserved in props) ctx.codes.push(`layout.reserved_key:${reserved}`);
  }
  const fields = schema.fields ?? {};
  const bindings = manifest.bindings ?? {};
  for (const key of Object.keys(props)) {
    if (key === "_breakpoints") continue;
    if (!(key in fields) && !(key in bindings)) {
      ctx.codes.push(`props.unknown_field:${key}`);
    }
  }
  for (const [name, spec] of Object.entries(fields)) {
    if (!(name in props) || props[name] === null) {
      if (spec.required) ctx.codes.push(`props.missing_field:${name}`);
      continue;
    }
    validateValue(spec, props[name], name, ctx);
  }
  // Breakpoint overrides (Phase 4B): whitelisted props only (`hidden`
  // everywhere), values judged by the base field spec.
  const rawBreakpoints = props["_breakpoints"];
  if (rawBreakpoints !== undefined && rawBreakpoints !== null) {
    if (!isPlainObject(rawBreakpoints)) {
      ctx.codes.push("props.type:_breakpoints");
    } else {
      for (const [bpName, overrides] of Object.entries(rawBreakpoints)) {
        if (bpName !== "mobile" && bpName !== "tablet") {
          ctx.codes.push(`props.unknown_field:_breakpoints.${bpName}`);
          continue;
        }
        if (!isPlainObject(overrides)) {
          ctx.codes.push(`props.type:_breakpoints.${bpName}`);
          continue;
        }
        for (const [prop, value] of Object.entries(overrides)) {
          if (prop === "hidden") {
            if (typeof value !== "boolean") {
              ctx.codes.push(`props.type:_breakpoints.${bpName}.hidden`);
            }
            continue;
          }
          if (!manifest.breakpointProps?.includes(prop) || !(prop in fields)) {
            ctx.codes.push(`props.breakpoint_prop:_breakpoints.${bpName}.${prop}`);
            continue;
          }
          if (value !== null) {
            validateValue(fields[prop], value, `_breakpoints.${bpName}.${prop}`, ctx);
          }
        }
      }
    }
  }
  for (const [slot, allowed] of Object.entries(bindings)) {
    if (!(slot in props) || props[slot] === null) continue;
    ctx.boundSlots++;
    const binding = props[slot];
    if (!isPlainObject(binding)) {
      ctx.codes.push(`binding.shape:${slot}`);
      continue;
    }
    const bindingKeys = Object.keys(binding).sort();
    if (bindingKeys.length !== 2 || bindingKeys[0] !== "provider" || bindingKeys[1] !== "query") {
      ctx.codes.push(`binding.shape:${slot}`);
      continue;
    }
    const provider = binding["provider"];
    const allowedList = Array.isArray(allowed) ? allowed : [allowed];
    if (typeof provider !== "string" || !allowedList.includes(provider)) {
      ctx.codes.push(`binding.provider:${slot}`);
      continue;
    }
    ctx.sources.add(`${provider}|${JSON.stringify(binding["query"])}`);
    ctx.codes.push(...validateBindingQuery(binding["query"], provider));
  }
}

/** §3.5 validation: returns error codes in PHP-validator order. */
export function validateDocument(input: unknown, manifests: ManifestSet = defaultManifests): string[] {
  if (!isPlainObject(input)) {
    return ["layout.type"];
  }
  const ctx: Ctx = { codes: [], boundSlots: 0, sources: new Set(), mediaCount: 0 };

  if (byteLength(JSON.stringify(input)) > MAX_DOCUMENT_BYTES) {
    ctx.codes.push("layout.too_large");
  }
  if (input["version"] !== 1) {
    ctx.codes.push("layout.version");
  }
  for (const key of Object.keys(input)) {
    if (key !== "version" && key !== "blocks") {
      ctx.codes.push("layout.blocks");
      break;
    }
  }

  const blocks = input["blocks"];
  if (!Array.isArray(blocks)) {
    ctx.codes.push("layout.blocks");
    return ctx.codes;
  }
  if (blocks.length > MAX_BLOCKS) {
    ctx.codes.push("layout.blocks");
  }

  const seenIds = new Set<string>();
  let totalBlocks = 0;

  // One nesting level (Phase 4A): a container block at the root may
  // carry leaf children in props.children; children are validated by
  // this same routine with the nesting rules (no section-in-section,
  // no chrome, no page-labels below the root). Emission order: the
  // parent's own codes first, then its children's, depth-first.
  const validateBlock = (block: unknown, nested: boolean): void => {
    totalBlocks++;
    if (!isPlainObject(block)) {
      ctx.codes.push("layout.block_shape");
      return;
    }
    const keys = Object.keys(block).sort();
    if (keys.join(",") !== "id,props,schemaVersion,type") {
      ctx.codes.push("layout.block_shape");
    }

    const id = block["id"];
    if (typeof id !== "string" || codePointLength(id) < 1 || codePointLength(id) > 64 || !BLOCK_ID_RE.test(id)) {
      ctx.codes.push("layout.block_id");
    } else {
      if (seenIds.has(id)) ctx.codes.push(`layout.duplicate_block_id:${id}`);
      seenIds.add(id);
    }

    const type = block["type"];
    let manifest: BlockManifest | null = null;
    let schema: BlockSchemaVersion | null = null;
    if (typeof type !== "string" || type === "") {
      ctx.codes.push("layout.block_type");
    } else if (type.includes("/")) {
      ctx.codes.push(`layout.third_party_type:${type}`);
    } else if (!BLOCK_TYPE_RE.test(type)) {
      ctx.codes.push("layout.block_type");
    } else if (!(type in manifests)) {
      ctx.codes.push(`layout.unknown_block_type:${type}`);
    } else {
      manifest = manifests[type];
      schema = schemaFor(manifest, block["schemaVersion"]);
      if (schema === null) {
        ctx.codes.push(`layout.unknown_schema:${type}@${renderScalar(block["schemaVersion"])}`);
      }
    }

    if (nested && manifest !== null && schema !== null) {
      if (manifest.container) ctx.codes.push("layout.nested_section");
      else if (manifest.category === "chrome") ctx.codes.push("layout.chrome_nested");
      else if (type === "page-labels") ctx.codes.push("layout.page_labels");
    }

    const props = block["props"];
    if (!isPlainObject(props)) {
      ctx.codes.push("layout.props");
      return;
    }
    if (byteLength(JSON.stringify(props)) > MAX_PROPS_BYTES) {
      ctx.codes.push("layout.props");
    }
    if (manifest === null || schema === null) return;
    validateProps(props, manifest, schema, ctx);

    if (!nested && manifest.container && Array.isArray(props["children"])) {
      for (const child of props["children"]) validateBlock(child, true);
    }
  };

  for (const block of blocks) validateBlock(block, false);

  if (totalBlocks > MAX_BLOCKS && blocks.length <= MAX_BLOCKS) {
    ctx.codes.push("layout.blocks");
  }
  if (ctx.boundSlots > MAX_BOUND_SLOTS) ctx.codes.push("layout.too_many_slots");
  if (ctx.sources.size > MAX_BINDING_SOURCES) ctx.codes.push("layout.too_many_sources");
  if (ctx.mediaCount > MAX_MEDIA_REFERENCES) ctx.codes.push("layout.too_many_media");

  return ctx.codes;
}

/**
 * Parses JSON text (or an already-parsed value) into a canonical
 * document, validating per §3.5. Objects stay objects — `{}` and `[]`
 * are distinct values throughout, mirroring the PHP decoder contract.
 */
export function parseDocument(
  input: string | unknown,
  manifests: ManifestSet = defaultManifests,
): ParseResult {
  let parsed: unknown = input;
  if (typeof input === "string") {
    try {
      parsed = JSON.parse(input);
    } catch {
      return { success: false, errors: ["request.malformed_json"] };
    }
  }
  const errors = validateDocument(parsed, manifests);
  if (errors.length > 0) return { success: false, errors };
  return { success: true, document: parsed as LayoutDocumentData };
}

/** Every binding declaration in a valid document (slot/provider/query). */
export function bindingDeclarations(
  document: LayoutDocumentData,
  manifests: ManifestSet = defaultManifests,
): Array<{ blockId: string; slot: string; provider: string; query: unknown }> {
  const out: Array<{ blockId: string; slot: string; provider: string; query: unknown }> = [];
  const walk = (block: LayoutBlock): void => {
    const manifest = manifests[block.type];
    if (manifest) {
      for (const slot of Object.keys(manifest.bindings ?? {})) {
        const value = block.props[slot];
        if (isPlainObject(value) && typeof value["provider"] === "string") {
          out.push({
            blockId: block.id,
            slot,
            provider: value["provider"],
            query: value["query"] ?? null,
          });
        }
      }
      if (manifest.container && Array.isArray(block.props["children"])) {
        for (const child of block.props["children"] as LayoutBlock[]) walk(child);
      }
    }
  };
  for (const block of document.blocks) walk(block);
  return out;
}

/** Manifest-driven media extraction (§3.6): image-kind fields only. */
export function mediaReferences(
  document: LayoutDocumentData | null,
  manifests: ManifestSet = defaultManifests,
): number[] {
  if (document === null) return [];
  const ids: number[] = [];
  const collect = (spec: FieldSpec, value: unknown): void => {
    if (value === null || value === undefined) return;
    if (spec.kind === "image" && isPlainObject(value)) {
      const mediaId = value["media_id"];
      if (typeof mediaId === "number" && Number.isInteger(mediaId)) ids.push(mediaId);
      return;
    }
    if (spec.kind === "array" && Array.isArray(value) && spec.items) {
      for (const item of value) collect(spec.items, item);
      return;
    }
    if (spec.kind === "object" && isPlainObject(value) && spec.fields) {
      for (const [name, sub] of Object.entries(spec.fields)) {
        if (name in value) collect(sub, value[name]);
      }
    }
  };
  const walk = (block: LayoutBlock): void => {
    const manifest = manifests[block.type];
    if (!manifest) return;
    const schema =
      manifest.schemas.find((s) => s.version === block.schemaVersion) ?? manifest.schemas[0];
    if (schema) {
      for (const [name, spec] of Object.entries(schema.fields)) {
        if (name in block.props) collect(spec, block.props[name]);
      }
    }
    if (manifest.container && Array.isArray(block.props["children"])) {
      for (const child of block.props["children"] as LayoutBlock[]) walk(child);
    }
  };
  for (const block of document.blocks) walk(block);
  return [...new Set(ids)].sort((a, b) => a - b);
}

/** Copy semantics (§6.2): the same document with regenerated block ids. */
export function withRegeneratedBlockIds(document: LayoutDocumentData): LayoutDocumentData {
  const used = new Set<string>();
  const collectIds = (blocks: LayoutBlock[]): void => {
    for (const b of blocks) {
      used.add(b.id);
      if (Array.isArray(b.props["children"])) {
        collectIds(b.props["children"] as LayoutBlock[]);
      }
    }
  };
  collectIds(document.blocks);
  const freshId = (): string => {
    let id = "";
    do {
      const bytes = new Uint8Array(6);
      crypto.getRandomValues(bytes);
      id = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    } while (used.has(id));
    used.add(id);
    return id;
  };
  const regenerate = (blocks: LayoutBlock[]): LayoutBlock[] =>
    blocks.map((b) => ({
      ...b,
      id: freshId(),
      props: Array.isArray(b.props["children"])
        ? { ...b.props, children: regenerate(b.props["children"] as LayoutBlock[]) }
        : b.props,
    }));
  return {
    version: 1,
    blocks: regenerate(document.blocks),
  };
}

/** Canonical JSON text of a document (unescaped, key order preserved). */
export function serializeDocument(document: LayoutDocumentData): string {
  return JSON.stringify(document);
}

// ---------------------------------------------------------------------------
// Zod schemas interpreted from the manifests (§3.3), exported for runtime
// consumers (forms, canvas). parseDocument above is the authoritative
// verdict path (exact §3.5 codes); these schemas mirror the same rules
// structurally for ergonomic reuse.
// ---------------------------------------------------------------------------

function zodForField(spec: FieldSpec): z.ZodType {
  switch (spec.kind) {
    case "text":
      return z
        .string()
        .min(1)
        .refine((s) => codePointLength(s) <= (spec.maxLength ?? 500), "maxLength")
        .refine((s) => !TEXT_CONTROL_RE.test(s), "controls");
    case "textarea":
      return z
        .string()
        .refine((s) => codePointLength(s) <= (spec.maxLength ?? 5000), "maxLength")
        .refine((s) => !TEXTAREA_CONTROL_RE.test(s), "controls");
    case "richtext":
      return z.string().refine((s) => codePointLength(s) <= 50000, "maxLength");
    case "number": {
      let schema = z.number().finite();
      if (spec.integer) schema = schema.refine((n) => Number.isInteger(n), "integer");
      if (spec.min !== undefined) schema = schema.min(spec.min);
      if (spec.max !== undefined) schema = schema.max(spec.max);
      return schema;
    }
    case "boolean":
      return z.boolean();
    case "select":
    case "radio":
      return spec.options?.length
        ? z.enum(spec.options as [string, ...string[]])
        : z.string();
    case "color":
      return z.string().regex(COLOR_RE);
    case "link":
      return z
        .string()
        .refine((s) => codePointLength(s) <= (spec.maxLength ?? 2048) && isValidLink(s), "link");
    case "image":
      return z.strictObject({
        media_id: z.number().int().min(1),
        alt: z.string().refine((s) => codePointLength(s) <= 500, "maxLength"),
      });
    case "array": {
      const item = spec.items ? zodForField(spec.items) : z.unknown();
      return z
        .array(item)
        .min(spec.minItems ?? 0)
        .max(spec.maxItems ?? 50);
    }
    case "object": {
      const shape: Record<string, z.ZodType> = {};
      for (const [name, sub] of Object.entries(spec.fields ?? {})) {
        shape[name] = sub.required ? zodForField(sub) : zodForField(sub).optional();
      }
      return z.strictObject(shape);
    }
    default:
      return z.unknown();
  }
}

/** Zod props schema for one block schema version, from its manifest. */
export function blockPropsSchema(
  manifest: BlockManifest,
  version: number,
): z.ZodType {
  const schema = manifest.schemas.find((s) => s.version === version);
  if (!schema) throw new Error(`unknown schema ${manifest.type}@${version}`);
  const shape: Record<string, z.ZodType> = {};
  for (const [name, spec] of Object.entries(schema.fields)) {
    shape[name] = spec.required ? zodForField(spec) : zodForField(spec).optional();
  }
  for (const slot of Object.keys(manifest.bindings ?? {})) {
    shape[slot] = z
      .strictObject({ provider: z.string(), query: z.unknown() })
      .optional();
  }
  // Breakpoint overrides ride along structurally; validateDocument
  // remains the authoritative verdict (whitelist judged there).
  shape["_breakpoints"] = z
    .strictObject({
      mobile: z.record(z.string(), z.unknown()).optional(),
      tablet: z.record(z.string(), z.unknown()).optional(),
    })
    .optional();
  return z.strictObject(shape) as unknown as z.ZodType;
}
