import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { type TenantMembership } from '@/shared/types/tenant.types'

/**
 * Store identity for the admin session (multi-tenancy §5/§8 phase 7).
 *
 * The selected store drives the `X-Tenant-Id` header on every admin API
 * call (api-client). It is persisted like the auth snapshot so a reload
 * keeps the same store, and it is cleared together with auth on sign-out
 * (resetSession) so a different user can never inherit it.
 */
interface TenantState {
  /** The signed-in user's own active stores (A5). */
  memberships: TenantMembership[]
  /** The store currently selected for admin requests; null before onboarding. */
  activeTenant: TenantMembership | null

  setMemberships: (memberships: TenantMembership[]) => void
  selectTenant: (tenant: TenantMembership | null) => void

  /**
   * Seed the store from the sign-in payload. `active_tenant` (present when
   * the user has exactly one store) wins; otherwise the first membership is
   * the deterministic default until the switcher changes it. A user with no
   * memberships stays without a tenant and is routed to onboarding.
   */
  initialize: (
    memberships: TenantMembership[],
    activeTenant?: TenantMembership | null,
  ) => void

  reset: () => void
}

export const useTenantStore = create<TenantState>()(
  persist(
    (set) => ({
      memberships: [],
      activeTenant: null,

      setMemberships: (memberships) => set({ memberships }),

      selectTenant: (activeTenant) => set({ activeTenant }),

      initialize: (memberships, activeTenant) =>
        set({
          memberships,
          activeTenant: activeTenant ?? memberships[0] ?? null,
        }),

      reset: () => set({ memberships: [], activeTenant: null }),
    }),
    {
      name: 'tenant-storage', // localStorage key
      partialize: (state) => ({
        memberships: state.memberships,
        activeTenant: state.activeTenant,
      }),
    },
  ),
)