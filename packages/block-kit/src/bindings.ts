// Binding provider contracts (plan §3.4): query validation, output
// validation, and the exact request each provider sends. Ports of the
// PHP BindingQueryValidator semantics — same verdicts, same codes.

import { bindingManifests as generatedBindingManifests } from "./generated/manifests";
import { MAX_SAFE_INTEGER } from "./document";

export interface BindingManifest {
  provider: string;
  maxResults?: number;
  endpoint?: string;
  query?: Record<string, BindingQuerySpec>;
  requestMapping?: Record<string, unknown>;
  output?: Record<string, BindingOutputSpec>;
}

export interface BindingQuerySpec {
  type: string;
  required?: boolean;
  nullable?: boolean;
  nullableUnlessPick?: string;
  options?: string[];
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  noWhitespace?: boolean;
}

export interface BindingOutputSpec {
  type: string;
  options?: string[];
  min?: number;
  fields?: Record<string, BindingOutputSpec>;
  values?: Record<string, BindingOutputSpec>;
  items?: BindingOutputSpec;
}

export type BindingManifestSet = Record<string, BindingManifest>;

export const defaultBindingManifests: BindingManifestSet =
  generatedBindingManifests as unknown as BindingManifestSet;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function codePointLength(value: string): number {
  return [...value].length;
}

/**
 * Integer value mirroring PHP's decode split: JSON integers within
 * int64 range are ints (rule-checked), larger magnitudes decode as
 * floats in PHP (type-checked). JS numbers are all doubles, so the
 * int64 boundary is emulated explicitly.
 */
export function bindingIntValue(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (!Number.isInteger(value)) return null;
  if (Math.abs(value) > 9223372036854775807) return null;
  return value;
}

function queryTypeCode(value: unknown, spec: BindingQuerySpec, key: string): string | null {
  switch (spec.type) {
    case "string":
      return typeof value === "string" ? null : `query.type:${key}`;
    case "boolean":
      return typeof value === "boolean" ? null : `query.type:${key}`;
    case "integer":
      return bindingIntValue(value) !== null ? null : `query.type:${key}`;
    default:
      return `query.type:${key}`;
  }
}

function queryRuleCode(value: unknown, spec: BindingQuerySpec, key: string): string | null {
  if (spec.type === "integer") {
    const int = bindingIntValue(value);
    if (int !== null) {
      if (
        Math.abs(int) > MAX_SAFE_INTEGER ||
        (spec.min !== undefined && int < spec.min) ||
        (spec.max !== undefined && int > spec.max)
      ) {
        return `query.rule:${key}`;
      }
    }
    return null;
  }
  if (spec.type === "string" && typeof value === "string") {
    if (spec.options && !spec.options.includes(value)) return `query.rule:${key}`;
    const length = codePointLength(value);
    if (
      (spec.minLength !== undefined && length < spec.minLength) ||
      (spec.maxLength !== undefined && length > spec.maxLength)
    ) {
      return `query.rule:${key}`;
    }
    if (spec.noWhitespace && /\s/u.test(value)) return `query.rule:${key}`;
  }
  return null;
}

/** Validates a binding query against its provider manifest (§3.4). */
export function validateBindingQuery(
  query: unknown,
  provider: string,
  manifests: BindingManifestSet = defaultBindingManifests,
): string[] {
  const manifest = manifests[provider];
  if (!manifest?.query) return ["query.unknown_provider"];
  const specs = manifest.query;

  if (!isPlainObject(query)) {
    return ["query.not_an_object"];
  }
  const values = query;
  const codes: string[] = [];

  for (const key of Object.keys(specs)) {
    if (!(key in values)) codes.push(`query.missing_key:${key}`);
  }
  for (const key of Object.keys(values)) {
    if (!(key in specs)) codes.push(`query.unknown_key:${key}`);
  }

  const pick = values["pick"];
  for (const [key, spec] of Object.entries(specs)) {
    if (!(key in values)) continue;
    const value = values[key];

    if (value === null) {
      if (spec.nullable && spec.nullableUnlessPick === undefined) continue;
      if (spec.nullableUnlessPick !== undefined) {
        if (pick !== spec.nullableUnlessPick) continue;
        codes.push(`query.rule:${key}`);
        continue;
      }
      codes.push(`query.null_not_allowed:${key}`);
      continue;
    }

    if (spec.nullableUnlessPick !== undefined && pick !== spec.nullableUnlessPick) {
      codes.push(queryTypeCode(value, spec, key) ?? `query.rule:${key}`);
      continue;
    }

    const typeCode = queryTypeCode(value, spec, key);
    if (typeCode !== null) {
      codes.push(typeCode);
      continue;
    }
    const ruleCode = queryRuleCode(value, spec, key);
    if (ruleCode !== null) codes.push(ruleCode);
  }

  return codes;
}

const TIMESTAMP_RE =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

function isValidTimestamp(value: string): boolean {
  const match = TIMESTAMP_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}

function outputValueCode(
  value: unknown,
  spec: BindingOutputSpec,
  key: string,
): string | null {
  const type = spec.type ?? "";
  const nullable = type.endsWith("_or_null");
  const base = nullable ? type.slice(0, -"_or_null".length) : type;

  if (value === null) {
    return nullable ? null : `output.null_not_allowed:${key}`;
  }

  switch (base) {
    case "integer": {
      const int = bindingIntValue(value);
      if (int === null) return `output.type:${key}`;
      if (spec.min !== undefined && int < spec.min) return `output.rule:${key}`;
      return null;
    }
    case "string":
      if (typeof value !== "string") return `output.type:${key}`;
      if (spec.options && !spec.options.includes(value)) return `output.rule:${key}`;
      return null;
    case "decimal":
      return typeof value === "string" && /^\d+\.\d{2}$/.test(value)
        ? null
        : `output.type:${key}`;
    case "timestamp":
      return typeof value === "string" && isValidTimestamp(value)
        ? null
        : `output.type:${key}`;
    case "object":
      return outputObjectCode(value, spec, key);
    case "array": {
      if (!Array.isArray(value)) return `output.type:${key}`;
      if (!spec.items) return null;
      for (const entry of value) {
        const code = outputValueCode(entry, spec.items, key);
        if (code !== null) return code;
      }
      return null;
    }
    default:
      return `output.type:${key}`;
  }
}

function outputObjectCode(
  value: unknown,
  spec: BindingOutputSpec,
  key: string,
): string | null {
  if (!isPlainObject(value)) return `output.type:${key}`;

  if (spec.values) {
    for (const entry of Object.values(value)) {
      if (!isPlainObject(entry)) return `output.type:${key}`;
      for (const [subKey, subSpec] of Object.entries(spec.values)) {
        if (!(subKey in entry)) return `output.missing_key:${subKey}`;
        const code = outputValueCode(entry[subKey], subSpec, subKey);
        if (code !== null) return code;
      }
    }
    return null;
  }

  if (spec.fields) {
    for (const subKey of Object.keys(spec.fields)) {
      if (!(subKey in value)) return `output.missing_key:${subKey}`;
    }
    for (const [subKey, subSpec] of Object.entries(spec.fields)) {
      const code = outputValueCode(value[subKey], subSpec, subKey);
      if (code !== null) return code;
    }
  }
  return null;
}

/** Validates one provider output item against its manifest (§3.4). */
export function validateBindingOutput(
  item: unknown,
  provider: string,
  manifests: BindingManifestSet = defaultBindingManifests,
): string[] {
  const manifest = manifests[provider];
  if (!manifest?.output) return ["output.unknown_provider"];
  if (!isPlainObject(item)) return ["output.type"];

  const specs = manifest.output;
  const codes: string[] = [];
  for (const key of Object.keys(specs)) {
    if (!(key in item)) codes.push(`output.missing_key:${key}`);
  }
  for (const [key, spec] of Object.entries(specs)) {
    if (!(key in item)) continue;
    const code = outputValueCode(item[key], spec, key);
    if (code !== null) codes.push(code);
  }
  return codes;
}

/**
 * The exact HTTP request a provider sends (§3.4 request mappings):
 * parameters in table order, page 1 implied by per_page. Brackets in
 * filter keys are percent-encoded by URLSearchParams.
 */
export function buildBindingRequest(
  provider: string,
  query: Record<string, unknown>,
  manifests: BindingManifestSet = defaultBindingManifests,
): { path: string; url: string; params: URLSearchParams } {
  const manifest = manifests[provider];
  if (!manifest) throw new Error(`unknown binding provider: ${provider}`);
  const endpoint = manifest.endpoint ?? "";
  const path = endpoint.replace(/^GET\s+/, "");
  const params = new URLSearchParams();
  // Paginated providers carry a limit; the single-resource providers
  // (menu by location, carousel by slug) fetch whole rows.
  if ("limit" in query) params.set("per_page", String(query["limit"]));

  if (provider === "catalog.products") {
    const pick = query["pick"];
    if (pick === "featured") params.set("featured", "true");
    else if (pick === "latest") params.set("sort", "-created_at");
    else if (pick === "category") params.set("filter[categories.id]", String(query["category_id"]));
    else if (pick === "brand") params.set("filter[brand.id]", String(query["brand_id"]));
  } else if (provider === "catalog.categories" || provider === "catalog.brands") {
    if (query["featured"] === true) params.set("featured", "true");
  } else if (provider === "content.posts") {
    if (query["featured"] === true) params.set("featured", "true");
    if (query["category_slug"] !== null && query["category_slug"] !== undefined) {
      params.set("category", String(query["category_slug"]));
    }
  } else if (provider === "navigation.menu") {
    params.set("filter[location]", String(query["location"]));
  } else if (provider === "carousel.slides") {
    params.set("filter[slug]", String(query["slug"]));
  }

  return { path, url: `${path}?${params.toString()}`, params };
}
