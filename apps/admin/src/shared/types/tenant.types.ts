/**
 * One store the signed-in user is an active member of (multi-tenancy §5,
 * A5). The sign-in response returns this list from `tenant_memberships` —
 * never from roles — and the admin switcher lists exactly these stores.
 *
 * `membershipsFor()` also returns each store's verified domains (primary
 * first) — the deep-link source for the header and tenant detail pages.
 */
export interface TenantMembership {
  id: number
  slug: string
  name: string
  /** Verified domains, primary first (deep-link source). */
  domains?: string[]
}