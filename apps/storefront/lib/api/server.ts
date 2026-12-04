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
