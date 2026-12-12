import { api, type ApiRequestOptions } from "./client";

// Server-side API access: injects the active request locale and forwards the
// visitor's storefront Host as X-Tenant-Host (backend host contract, §7).
// next-intl/server and next/headers are imported dynamically to keep this
// module out of client bundles.

export async function serverApiGet<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const [{ getLocale }, { headers }] = await Promise.all([
    import("next-intl/server"),
    import("next/headers"),
  ]);
  const [locale, requestHeaders] = await Promise.all([getLocale(), headers()]);
  const tenantHost = options.tenantHost ?? requestHeaders.get("host");
  return api.get<T>(path, { ...options, locale, tenantHost });
}

/** POST mirror of serverApiGet (edit-session redeem/verify, Phase 3A). */
export async function serverApiPost<T>(
  path: string,
  body: unknown,
  options: ApiRequestOptions = {},
): Promise<T> {
  const [{ getLocale }, { headers }] = await Promise.all([
    import("next-intl/server"),
    import("next/headers"),
  ]);
  // Route handlers have no next-intl request store: getLocale() can
  // throw there, so an explicit options.locale (or the fallback)
  // wins without touching it.
  const locale =
    options.locale ??
    (await getLocale().catch(() => undefined));
  const requestHeaders = await headers();
  const tenantHost = options.tenantHost ?? requestHeaders.get("host");
  return api.post<T>(path, body, { ...options, locale, tenantHost });
}
