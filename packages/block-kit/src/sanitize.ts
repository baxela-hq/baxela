// Rich-text allow-list enforcement (plan §3.5 backend rules, §3.7
// sanitizer). One canonical config (contracts/rich-text.json, embedded
// via the generated manifests) drives all three consumers: the editor
// configuration, the save-time validator, and the renderer sanitizer.

import DOMPurify from "isomorphic-dompurify";
import { richTextConfig } from "./generated/manifests";

const config = richTextConfig as unknown as {
  maxLength: number;
  tags: string[];
  attributes: Record<string, Record<string, unknown>>;
  style: Record<string, string[]>;
};

export const RICH_TEXT_MAX_LENGTH: number = config.maxLength;

/**
 * The link rule of §3.5: a root-relative path (exactly one leading slash,
 * second character neither `/` nor `\`), or an absolute `https://` URL
 * with a host; no backslash, whitespace, or control characters; at most
 * 2048 code points.
 */
export function isValidLink(value: string): boolean {
  if ([...value].length > 2048 || value.includes("\\")) return false;
  if (/[\s\u0000-\u001f\u007f]/u.test(value)) return false;
  if (value.startsWith("https://")) {
    try {
      return new URL(value).host !== "";
    } catch {
      return false;
    }
  }
  if (value.startsWith("/")) {
    const second = [...value][1];
    return second !== "/" && second !== "\\";
  }
  return false;
}

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr",
]);

interface ParsedTag {
  tag: string;
  attrs: Array<{ name: string; value: string }>;
  selfClosing: boolean;
}

/**
 * Tokenizes HTML into tags (lenient like DOMDocument: unclosed tags do
 * not fail; mismatched closers are ignored). Returns comment/CDATA/PI
 * markers as findings. Used by the validator so the same code runs in
 * browsers, Node servers, and tests without a DOM.
 */
function tokenize(html: string): Array<ParsedTag | { comment: true }> {
  const out: Array<ParsedTag | { comment: true }> = [];
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) break;
    if (html.startsWith("<!--", lt) || html.startsWith("<![CDATA[", lt) || html.startsWith("<?", lt)) {
      out.push({ comment: true });
      const end = html.indexOf("-->", lt);
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith("</", lt)) {
      const gt = html.indexOf(">", lt);
      i = gt === -1 ? html.length : gt + 1;
      continue;
    }
    const open = /^<([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^<>]*?)?)(\/?)>/.exec(html.slice(lt));
    if (!open) {
      i = lt + 1;
      continue;
    }
    const [, rawTag, rawAttrs, slash] = open;
    const attrs: Array<{ name: string; value: string }> = [];
    const attrRe = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let m: RegExpExecArray | null;
    const attrSrc = rawAttrs ?? "";
    while ((m = attrRe.exec(attrSrc)) !== null) {
      attrs.push({ name: m[1].toLowerCase(), value: m[2] ?? m[3] ?? m[4] ?? "" });
    }
    out.push({
      tag: rawTag.toLowerCase(),
      attrs,
      selfClosing: slash === "/" || VOID_TAGS.has(rawTag.toLowerCase()),
    });
    i = lt + open[0].length;
  }
  return out;
}

function styleIsValid(value: string): boolean {
  const allowed = config.style["text-align"] ?? [];
  const declarations = value.split(";").map((d) => d.trim()).filter((d) => d !== "");
  if (declarations.length !== 1) return false;
  const match = /^text-align\s*:\s*(.+)$/.exec(declarations[0]);
  return match !== null && allowed.includes(match[1].trim());
}

/**
 * Save-time rich-text verdict (backend rules of §3.5): error codes in
 * document order, empty when valid. Never cleans — rejects.
 */
export function validateRichText(html: string): string[] {
  if ([...html].length > RICH_TEXT_MAX_LENGTH) {
    return ["richtext.too_long"];
  }
  if (html.trim() === "") return [];

  const codes: string[] = [];
  for (const token of tokenize(html)) {
    if ("comment" in token) {
      codes.push("richtext.comment");
      continue;
    }
    const { tag, attrs } = token;
    if (!config.tags.includes(tag)) {
      codes.push(`richtext.tag:${tag}`);
    }
    const allowed = (config.attributes[tag] ?? {}) as Record<string, unknown>;
    for (const attr of attrs) {
      if (!Object.prototype.hasOwnProperty.call(allowed, attr.name)) {
        codes.push(`richtext.attribute:${attr.name}`);
        continue;
      }
      if (attr.name === "href" && !isValidLink(attr.value)) {
        codes.push("richtext.link");
      } else if (attr.name === "target" && attr.value !== "_blank") {
        codes.push("richtext.attribute:target");
      } else if (attr.name === "rel") {
        const allowedRel = (allowed["rel"] as string[] | undefined) ?? [];
        const tokens = attr.value.trim().split(/\s+/).filter(Boolean);
        if (tokens.some((t) => !allowedRel.includes(t))) {
          codes.push("richtext.attribute:rel");
        }
      } else if (attr.name === "style" && !styleIsValid(attr.value)) {
        codes.push("richtext.style");
      }
    }
  }
  return codes;
}

function normalizeStyle(value: string): string | null {
  const allowed = config.style["text-align"] ?? [];
  const declarations = value.split(";").map((d) => d.trim()).filter((d) => d !== "");
  for (const declaration of declarations) {
    const match = /^text-align\s*:\s*(.+)$/.exec(declaration);
    if (match && allowed.includes(match[1].trim())) {
      return `text-align:${match[1].trim()}`;
    }
  }
  return null;
}

/**
 * The one renderer sanitizer (§3.7): isomorphic-dompurify with the
 * canonical configuration. `style` survives only as a single valid
 * `text-align` declaration; `target` only as `_blank`; `rel` only with
 * allow-listed tokens.
 */
export function sanitizeRichText(html: string): string {
  interface AttrData {
    attrName: string;
    attrValue: string;
    keepAttr: boolean;
    forceKeepAttr?: boolean;
    allowedAttributes?: string[];
  }

  const purifier = DOMPurify as unknown as {
    sanitize: (html: string, config: Record<string, unknown>) => string;
    addHook: (entry: string, fn: (node: Element, data: AttrData, config: unknown) => void) => void;
    removeHook: (entry: string, fn: unknown) => void;
  };

  // DOMPurify ≥3.4 hook protocol: mutate data.keepAttr (false drops the
  // attribute) / data.forceKeepAttr (bypasses the allowlist check) and
  // data.attrValue (rewritten value). Return values are ignored.
  const hook = (node: Element, data: AttrData): void => {
    if (data.attrName === "style") {
      const declarations = data.attrValue.split(";").map((d) => d.trim()).filter((d) => d !== "");
      const normalized = normalizeStyle(data.attrValue);
      if (normalized === null) {
        data.keepAttr = false;
        return;
      }
      // A single valid declaration is kept verbatim (accepted content
      // round-trips unchanged, §12); extra declarations are dropped by
      // rewriting to the normalized single declaration. forceKeepAttr
      // skips DOMPurify's value-setting step, so it is only set on the
      // verbatim path.
      if (declarations.length > 1) {
        data.attrValue = normalized;
      } else {
        data.forceKeepAttr = true;
      }
      return;
    }
    if (data.attrName === "target") {
      if (data.attrValue !== "_blank") {
        data.keepAttr = false;
      } else {
        data.forceKeepAttr = true;
      }
      return;
    }
    if (data.attrName === "rel") {
      const allowed =
        ((config.attributes[node.tagName?.toLowerCase() ?? ""] as Record<string, unknown> | undefined)?.["rel"] as
          | string[]
          | undefined) ?? [];
      const kept = data.attrValue.trim().split(/\s+/).filter((t) => allowed.includes(t));
      if (kept.length === 0) {
        data.keepAttr = false;
        return;
      }
      data.attrValue = kept.join(" ");
      data.forceKeepAttr = true;
    }
  };

  purifier.addHook("uponSanitizeAttribute", hook);
  try {
    return purifier.sanitize(html, {
      ALLOWED_TAGS: config.tags,
      ALLOWED_ATTR: ["href", "target", "rel", "style"],
      ALLOWED_URI_REGEXP: /^(?:https:\/\/[^\s\\]+|\/(?![/\\])[^\s\\]*)$/,
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
      KEEP_CONTENT: true,
    });
  } finally {
    purifier.removeHook("uponSanitizeAttribute", hook);
  }
}
