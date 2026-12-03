import { useAuthStore } from '@/stores/auth-store'
import { useTenantStore } from '@/stores/tenant-store'

/**
 * Drop the whole session: credentials plus the selected store. Used on
 * sign-out and on a 401, so a later user on the same browser never inherits
 * the previous user's memberships or `X-Tenant-Id`.
 */
export function resetSession(): void {
  useAuthStore.getState().reset()
  useTenantStore.getState().reset()
}