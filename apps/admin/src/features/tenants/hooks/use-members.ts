import { useQuery } from '@tanstack/react-query'
import { fetchMemberships } from '../api/members.api'
import { FeatureRoutes } from '../data/routes'
import { type TenantMember } from '../data/schema'

/**
 * Members of the ACTIVE store (multi-tenancy §6.5 Category 2). The backend
 * scopes the query to the context tenant; the caller only renders it for
 * users holding `tenant.admin.memberships.list`.
 */
export function useMemberships(enabled = true) {
  return useQuery<TenantMember[]>({
    queryKey: [FeatureRoutes.MEMBERS_CACHE_KEY],
    queryFn: fetchMemberships,
    enabled,
  })
}