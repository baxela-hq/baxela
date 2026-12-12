// Builder API origin (plan §8.6, F73) and Content Security Policy
// (F73/F76). Pure functions — unit-tested by the Q series (§12).

export const API_BASE_URL_VARIABLE = "NEXT_PUBLIC_API_BASE_URL";
export const STOREFRONT_URL_VARIABLE = "NEXT_PUBLIC_STOREFRONT_URL";
export const FRAME_ANCESTORS_VARIABLE = "BUILDER_FRAME_ANCESTORS";

/** Development fallback when the variable is absent (§8.6 step 5). */
export const DEV_API_BASE_URL = "http://localhost:8085/api/v1";

export interface ResolveBaseUrlDeps {
  warn?: (message: string) => void;
}

/**
 * resolveApiBaseUrl(raw, nodeEnv) -> URL (§8.6):
 * 1 trim, 2 parse (http/https + host), 3 no credentials/query/fragment,
 * 4 path exactly "/api/v1" (one trailing slash tolerated, removed),
 * 5 absent: production throws naming the variable, else the dev
 *   default with one warning.
 */
export function resolveApiBaseUrl(
  raw: string | undefined,
  nodeEnv: string | undefined,
  deps: ResolveBaseUrlDeps = {},
): URL {
  const trimmed = raw?.trim() ?? "";
  if (trimmed === "") {
    if (nodeEnv === "production") {
      throw new Error(
        `${API_BASE_URL_VARIABLE} is required in production: set it to the backend origin including /api/v1 (for example https://api.example.com/api/v1).`,
      );
    }
    (deps.warn ?? ((m: string) => console.warn(m)))(
      `${API_BASE_URL_VARIABLE} is not set; falling back to ${DEV_API_BASE_URL}. Set ${API_BASE_URL_VARIABLE} to override.`,
    );
    return new URL(DEV_API_BASE_URL);
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error(
      `${API_BASE_URL_VARIABLE} "${trimmed}" is not a valid absolute URL. It must look like https://api.example.com/api/v1.`,
    );
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      `${API_BASE_URL_VARIABLE} "${trimmed}" must use http or https; got ${url.protocol.replace(":", "")}.`,
    );
  }
  if (!url.hostname) {
    throw new Error(`${API_BASE_URL_VARIABLE} "${trimmed}" must include a host.`);
  }
  if (url.username || url.password) {
    throw new Error(`${API_BASE_URL_VARIABLE} "${trimmed}" must not contain credentials.`);
  }
  if (url.search) {
    throw new Error(`${API_BASE_URL_VARIABLE} "${trimmed}" must not contain a query string.`);
  }
  if (url.hash) {
    throw new Error(`${API_BASE_URL_VARIABLE} "${trimmed}" must not contain a fragment.`);
  }
  const path = url.pathname === "/api/v1/" ? "/api/v1" : url.pathname;
  if (path !== "/api/v1") {
    throw new Error(
      `${API_BASE_URL_VARIABLE} "${trimmed}" must end with exactly /api/v1; got path ${url.pathname}.`,
    );
  }
  url.pathname = path;
  return url;
}

/**
 * Strict origin check used for NEXT_PUBLIC_STOREFRONT_URL and every
 * BUILDER_MEDIA_ORIGINS entry (§8.6): an origin with no path, query,
 * fragment or credentials. The error names the offending entry.
 */
export function parseStrictOrigin(raw: string, variable: string): URL {
  const trimmed = raw.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error(`${variable} entry "${raw}" is not a valid absolute URL.`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      `${variable} entry "${raw}" must be an http(s) origin; got ${url.protocol.replace(":", "")}.`,
    );
  }
  if (!url.hostname) {
    throw new Error(`${variable} entry "${raw}" must include a host.`);
  }
  if (url.username || url.password) {
    throw new Error(`${variable} entry "${raw}" must not contain credentials.`);
  }
  if (url.search) {
    throw new Error(`${variable} entry "${raw}" must not contain a query string.`);
  }
  if (url.hash) {
    throw new Error(`${variable} entry "${raw}" must not contain a fragment.`);
  }
  if (url.pathname !== "/" && url.pathname !== "") {
    throw new Error(`${variable} entry "${raw}" must be an origin with no path; got ${url.pathname}.`);
  }
  return new URL(`${url.protocol}//${url.host}`);
}

/** Parses BUILDER_MEDIA_ORIGINS (comma-separated strict origins). */
export function parseMediaOrigins(raw: string | undefined): URL[] {
  if (!raw || raw.trim() === "") return [];
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "")
    .map((entry) => parseStrictOrigin(entry, "BUILDER_MEDIA_ORIGINS"));
}

/**
 * Validates NEXT_PUBLIC_STOREFRONT_URL when set (§8.6): an origin
 * with no path. Absent is allowed in development; the "view on the
 * storefront" affordance simply has nowhere to point.
 */
export function resolveStorefrontOrigin(raw: string | undefined): URL | null {
  if (!raw || raw.trim() === "") return null;
  return parseStrictOrigin(raw, STOREFRONT_URL_VARIABLE);
}

/**
 * E2: origins allowed to frame this app (the admin panel embedding the
 * editor). Empty/unset keeps the §8.6 posture — `frame-ancestors
 * 'none'`. Each entry is parsed as a strict origin so a full URL or a
 * wildcard cannot slip through.
 */
export function parseFrameAncestors(raw: string | undefined): string[] {
  if (!raw || raw.trim() === "") return [];
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "")
    .map((entry) => parseStrictOrigin(entry, FRAME_ANCESTORS_VARIABLE).origin);
}

/**
 * The builder CSP (§8.6, Q16): default-src 'self'; connect-src 'self'
 * + API origin; img-src 'self' data: blob: + API origin + storefront
 * origin + media origins; frame-ancestors 'none'. No other origin
 * appears. script-src/style-src carry 'unsafe-inline' because Next
 * bootstraps with inline scripts (the storefront's tracked
 * follow-up, apps/storefront/next.config.ts); 'unsafe-eval' is
 * development-only for React dev tooling.
 */
export function buildContentSecurityPolicy(args: {
  apiOrigin: string;
  storefrontOrigin?: string | null;
  mediaOrigins?: string[];
  frameAncestors?: string[];
  unsafeEval?: boolean;
}): string {
  const imgSrc = ["'self'", "data:", "blob:", args.apiOrigin];
  if (args.storefrontOrigin) imgSrc.push(args.storefrontOrigin);
  for (const origin of args.mediaOrigins ?? []) {
    if (!imgSrc.includes(origin)) imgSrc.push(origin);
  }
  const scriptSrc = args.unsafeEval
    ? "'self' 'unsafe-inline' 'unsafe-eval'"
    : "'self' 'unsafe-inline'";
  // E2: 'none' unless the deployment names its admin origin(s).
  const frameAncestors = args.frameAncestors?.length ? args.frameAncestors.join(" ") : "'none'";
  // Phase 3B: the Live-page canvas frames the real storefront, so
  // the storefront origin joins frame-src when configured.
  const frameSrc = ["'self'", ...(args.storefrontOrigin ? [args.storefrontOrigin] : [])];
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    `connect-src 'self' ${args.apiOrigin}`,
    `img-src ${imgSrc.join(" ")}`,
    `frame-src ${frameSrc.join(" ")}`,
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");
}

/** The browser-visible base URL string (no trailing slash). */
export function apiBaseUrlString(raw: string | undefined, nodeEnv: string | undefined): string {
  return resolveApiBaseUrl(raw, nodeEnv).toString().replace(/\/$/, "");
}
