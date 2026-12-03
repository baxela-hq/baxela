const STOREFRONT_BASE =
  import.meta.env.VITE_STORE_FRONT_URL ?? 'http://localhost:3000'

/**
 * The storefront URL for a tenant domain, keeping the configured base's
 * scheme and port (the develop stack serves tenants on `a.localhost:3000`,
 * production on `https://<domain>`). Falls back to the configured base when
 * the store has no verified domain yet.
 */
export function storefrontUrlForDomain(
  domain: string | null | undefined,
): string {
  const base = new URL(STOREFRONT_BASE)
  const fallback = STOREFRONT_BASE.replace(/\/+$/, '')

  if (!domain) {
    return fallback
  }

  const port = base.port ? `:${base.port}` : ''

  return `${base.protocol}//${domain}${port}`
}
