import { useQuery } from '@tanstack/react-query'
import {
  fetchOneTenant,
  fetchTenantDomains,
  fetchTenants,
} from '../api/tenants.api'
import { FeatureRoutes } from '../data/routes'
import { type Tenant, type TenantDomain } from '../data/schema'

/** The platform tenant directory (super-admin only server-side). */
export function useTenants() {
  return useQuery<Tenant[]>({
    queryKey: [FeatureRoutes.CACHE_KEY],
    queryFn: fetchTenants,
  })
}

export function useOneTenant(id: string | undefined) {
  return useQuery<Tenant>({
    queryKey: [FeatureRoutes.CACHE_SINGLE_KEY, id],
    queryFn: () => fetchOneTenant(id as string),
    enabled: Boolean(id),
  })
}

export function useTenantDomains(id: string | undefined) {
  return useQuery<TenantDomain[]>({
    queryKey: [FeatureRoutes.DOMAINS_CACHE_KEY, id],
    queryFn: () => fetchTenantDomains(id as string),
    enabled: Boolean(id),
  })
}