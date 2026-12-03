import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Check, ChevronsUpDown, Plus, Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { fetchTenants } from '@/features/tenants/api/tenants.api'
import { type Tenant } from '@/features/tenants/data/schema'
import { useAuthStore } from '@/stores/auth-store'
import { useTenantStore } from '@/stores/tenant-store'
import { type TenantMembership } from '@/shared/types/tenant.types'

/**
 * A store in the switcher's shape: verified domains, primary first.
 */
function asMembership(tenant: Tenant): TenantMembership {
  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    domains: tenant.domains
      ?.filter((domain) => domain.status === 'verified')
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
      .map((domain) => domain.domain),
  }
}

/**
 * The active-store switcher in the header cluster (rows 16/34). Regular
 * members see their OWN stores (A5); the platform super-admin — who may
 * enter any store via X-Tenant-Id (§3.2 row 7) — sees every store on the
 * installation. Switching reuses the established contract: select,
 * resetQueries (refetch under the new X-Tenant-Id, cancel in-flight),
 * router invalidate — rapid back-and-forth never mixes tenants.
 *
 * Renders nothing before onboarding (no memberships = no store to show).
 */
export function StoreSwitcherMenu() {
  const { t } = useAppTranslation('tenant/tenant')
  const queryClient = useQueryClient()
  const router = useRouter()
  const navigate = useNavigate()
  const { memberships, activeTenant, selectTenant } = useTenantStore()
  const isSuperAdmin = useAuthStore(
    (state) => state.user?.permissions?.includes('*') ?? false,
  )

  // Platform-wide store list, super-admin only (the /tenants source).
  const { data: allTenants, isLoading } = useQuery({
    queryKey: ['tenants', 'all'],
    queryFn: fetchTenants,
    enabled: isSuperAdmin,
  })

  if (memberships.length === 0 && !isSuperAdmin) {
    return null
  }

  const stores = isSuperAdmin
    ? (allTenants ?? []).map(asMembership)
    : memberships

  const active = activeTenant ?? stores[0] ?? null

  const handleSelect = (tenant: TenantMembership) => {
    if (tenant.id === active?.id) return

    selectTenant(tenant)
    void queryClient.resetQueries()
    void router.invalidate()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' className='h-9 gap-2 px-2'>
          <Store className='size-4 shrink-0' />
          <span className='max-w-40 truncate text-sm font-medium'>
            {isLoading && stores.length === 0 ? '…' : (active?.name ?? '')}
          </span>
          <ChevronsUpDown className='size-3.5 shrink-0 text-muted-foreground' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='min-w-56'>
        <DropdownMenuLabel className='text-xs text-muted-foreground'>
          {t('switcher.label')}
        </DropdownMenuLabel>
        {stores.map((tenant) => (
          <DropdownMenuItem
            key={tenant.id}
            onClick={() => handleSelect(tenant)}
            className='gap-2 p-2'
          >
            <div className='flex size-6 items-center justify-center rounded-sm border'>
              <Store className='size-3.5 shrink-0' />
            </div>
            <span className='flex-1 truncate'>{tenant.name}</span>
            {tenant.id === active?.id ? (
              <Check className='size-4 shrink-0' />
            ) : null}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className='gap-2 p-2'
          onClick={() => void navigate({ to: '/onboarding' })}
        >
          <div className='flex size-6 items-center justify-center rounded-md border bg-background'>
            <Plus className='size-4 shrink-0' />
          </div>
          <span className='font-medium text-muted-foreground'>
            {t('switcher.create')}
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
