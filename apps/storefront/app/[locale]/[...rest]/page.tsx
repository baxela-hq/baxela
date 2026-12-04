import { notFound } from "next/navigation";

/**
 * Catch-all under the locale segment: every unmatched URL (e.g. /en/categories)
 * is routed to the localized app/[locale]/not-found.tsx, which renders the 404
 * body in the request's language. URLs outside a locale segment (e.g.
 * /unknown.txt) still fall through to app/global-not-found.tsx.
 */
export default function CatchAllPage() {
  notFound();
}