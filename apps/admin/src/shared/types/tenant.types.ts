/**
 * One store the signed-in user is an active member of (multi-tenancy §5,
 * A5). The sign-in response returns this list from `tenant_memberships` —
 * never from roles — and the admin switcher lists exactly these stores.
 *
 * The backend's `membershipsFor()` returns id/slug/name only; the primary
 * verified domain is not part of the payload (deep-links resolve it later).
 */
export interface TenantMembership {
  id: number
  slug: string
  name: string
  /** Verified domains, primary first (deep-link source). */
  domains?: string[]
}