import { getLocale, setRequestLocale } from "next-intl/server";
import NotFoundContent from "@/components/not-found-content";

/**
 * Localized 404 for URLs under a valid locale segment (e.g. /en/categories).
 * Next.js does not pass route params to not-found files, so resolve the
 * active locale through next-intl before rendering shared translated content.
 */
export default async function LocaleNotFound() {
  const locale = await getLocale();
  setRequestLocale(locale);

  return <NotFoundContent />;
}