const BUILDER_BASE = (
  import.meta.env.VITE_BUILDER_URL ?? ''
).replace(/\/+$/, '')

/**
 * The Template Builder editor URL for a page layout (plan §10.3,
 * Q20): `${VITE_BUILDER_URL}/pages/{pageId}/edit?lang={code}` with
 * trailing slashes stripped from the configured base. Without the
 * variable the builder is not linked at all — undefined, and the
 * "Open in Builder" link is not rendered.
 */
export function builderUrlForPage(
  pageId: number | string,
  language: string,
): string | undefined {
  if (!BUILDER_BASE) return undefined
  return `${BUILDER_BASE}/pages/${pageId}/edit?lang=${encodeURIComponent(language)}`
}
