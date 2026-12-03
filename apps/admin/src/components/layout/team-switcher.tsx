import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Check, ChevronsUpDown, Plus, Store } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { useDirection } from '@/context/direction-provider'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { useTenantStore } from '@/stores/tenant-store'
import { type TenantMembership } from '@/shared/types/tenant.types'

/**
 * Store switcher (multi-tenancy §8 phase 7, rows 16/34). Lists ONLY the
 * signed-in member's own stores (A5) from the sign-in memberships payload.
 *
 * Switching selects the store, clears the whole query cache, and
 * invalidates the router. Every mounted list then refetches under the new
 * `X-Tenant-Id` (the header is read at request time from the tenant store);
 * a response that started under the previous store is discarded with the
 * cleared cache, so rapid back-and-forth never mixes tenants (row 34).
 */
export function TeamSwitcher() {
  const { isMobile } = useSidebar()
  const { dir } = useDirection()
  const { t } = useAppTranslation('tenant/tenant')
  const queryClient = useQueryClient()
  const router = useRouter()
  const navigate = useNavigate()
  const { memberships, activeTenant, selectTenant } = useTenantStore()

  const active = activeTenant ?? memberships[0] ?? null

  const handleSelect = (tenant: TenantMembership) => {
    if (tenant.id === active?.id) return

    selectTenant(tenant)

    // resetQueries (not clear): it refetches every ACTIVE query immediately
    // with the new X-Tenant-Id, so mounted pages re-render with their own
    // store's data. clear() destroys the active observers without a refetch
    // until something else re-renders the page — the stale-render bug.
    void queryClient.resetQueries()
    void router.invalidate()
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size='lg'
              className='data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground'
            >
              <div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
                <Store className='size-4' />
              </div>
              <div className='grid flex-1 text-start text-sm leading-tight'>
                <span className='truncate font-semibold'>
                  {active?.name ?? t('switcher.empty')}
                </span>
                <span className='truncate text-xs'>{t('switcher.label')}</span>
              </div>
              <ChevronsUpDown className='ms-auto' />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className='w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg'
            align='start'
            side={isMobile ? 'bottom' : dir === 'rtl' ? 'left' : 'right'}
            sideOffset={4}
          >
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
                  <Store className='size-4 shrink-0' />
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
                <Plus className='size-4' />
              </div>
              <span className='font-medium text-muted-foreground'>
                {t('switcher.create')}
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}