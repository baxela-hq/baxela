import { useQueryClient } from '@tanstack/react-query'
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
import { useTenantStore } from '@/stores/tenant-store'
import { type TenantMembership } from '@/shared/types/tenant.types'

/**
 * Compact store switcher for the header cluster (rows 16/34): shows the
 * active store and switches between the member's own stores (A5). Switching
 * reuses the sidebar switcher's contract — select, resetQueries (refetch
 * everything under the new X-Tenant-Id, cancel in-flight), router
 * invalidate — so rapid back-and-forth never mixes tenants.
 *
 * Renders nothing before onboarding (no memberships = no store to show).
 */
export function StoreSwitcherMenu() {
  const { t } = useAppTranslation('tenant/tenant')
  const queryClient = useQueryClient()
  const router = useRouter()
  const navigate = useNavigate()
  const { memberships, activeTenant, selectTenant } = useTenantStore()

  if (memberships.length === 0) {
    return null
  }

  const handleSelect = (tenant: TenantMembership) => {
    if (tenant.id === activeTenant?.id) return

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
            {activeTenant?.name ?? memberships[0]?.name}
          </span>
          <ChevronsUpDown className='size-3.5 shrink-0 text-muted-foreground' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='min-w-56'>
        <DropdownMenuLabel className='text-xs text-muted-foreground'>
          {t('switcher.label')}
        </DropdownMenuLabel>
        {memberships.map((tenant) => (
          <DropdownMenuItem
            key={tenant.id}
            onClick={() => handleSelect(tenant)}
            className='gap-2 p-2'
          >
            <div className='flex size-6 items-center justify-center rounded-sm border'>
              <Store className='size-3.5 shrink-0' />
            </div>
            <span className='flex-1 truncate'>{tenant.name}</span>
            {tenant.id === activeTenant?.id ? (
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
