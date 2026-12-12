// Global style kit (Phase 4C): parse the `style_kit` setting JSON
// (colors + font family) into the CSS custom-property overrides the
// storefront shell and the builder canvas inject. The backend
// validates on save (SettingRequest); this parser re-validates
// defensively — anything malformed simply yields no override, so a
// hand-edited or legacy value can never break out of the <style>
// element or the declaration.

export interface StyleKit {
  colors: Partial<Record<"primary" | "accent" | "background" | "foreground" | "muted" | "border", string>>;
  fontFamily?: string;
}

const COLOR_TOKENS = ["primary", "accent", "background", "foreground", "muted", "border"] as const;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const FONT_RE = /^[A-Za-z0-9\s\-,'"]+$/;

export function parseStyleKit(raw: string | null | undefined): StyleKit | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;

  const record = parsed as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key !== "colors" && key !== "fontFamily") return null;
  }

  const colors: StyleKit["colors"] = {};
  if (record["colors"] !== undefined) {
    if (typeof record["colors"] !== "object" || record["colors"] === null || Array.isArray(record["colors"])) {
      return null;
    }
    for (const [name, value] of Object.entries(record["colors"] as Record<string, unknown>)) {
      if (!(COLOR_TOKENS as readonly string[]).includes(name)) return null;
      if (typeof value !== "string" || !COLOR_RE.test(value)) return null;
      colors[name as keyof StyleKit["colors"]] = value;
    }
  }

  let fontFamily: string | undefined;
  if (record["fontFamily"] !== undefined) {
    const value = record["fontFamily"];
    if (typeof value !== "string" || value.length > 120 || !FONT_RE.test(value)) return null;
    fontFamily = value;
  }

  if (Object.keys(colors).length === 0 && !fontFamily) return null;
  return { colors, ...(fontFamily ? { fontFamily } : {}) };
}

/**
 * CSS text for the kit, or null when unset. Emitted under both :root
 * and the dark-mode attribute selector because
 * `html[data-mode="dark"]` (specificity 0,1,1) would otherwise beat
 * a plain :root rule and dark mode would ignore the kit.
 */
export function styleKitCss(raw: string | null | undefined): string | null {
  const kit = parseStyleKit(raw);
  if (!kit) return null;

  const declarations: string[] = [];
  for (const token of COLOR_TOKENS) {
    const value = kit.colors[token];
    if (value) declarations.push(`--${token}:${value}`);
  }
  if (kit.fontFamily) declarations.push(`--font-sans:${kit.fontFamily}`);

  const body = declarations.join(";");
  return `:root{${body}}html[data-mode="dark"]{${body}}`;
}
