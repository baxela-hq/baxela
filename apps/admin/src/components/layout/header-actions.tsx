import { ExternalLink } from 'lucide-react'
import { ConfigDrawer } from '@/components/config-drawer'
import { NotificationsMenu } from '@/features/notification/components/notifications-menu'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { StoreSwitcherMenu } from '@/components/layout/store-switcher-menu'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { storefrontUrlForDomain } from '@/shared/lib/storefront-url'
import { useTenantStore } from '@/stores/tenant-store'

/**
 * The right-side header cluster shared by every page — hoisted here so
 * the store switcher, notifications bell (and future additions) land
 * everywhere at once.
 */
export function HeaderActions() {
  const { t } = useAppTranslation('shared/layout')
  const { activeTenant } = useTenantStore()

  return (
    <div className='ms-auto flex items-center gap-2 space-x-4'>
      <StoreSwitcherMenu />
      <Button
        variant='ghost'
        size='icon'
        className='scale-95 rounded-full'
        asChild
      >
        <a
          href={storefrontUrlForDomain(activeTenant?.domains?.[0] ?? null)}
          target='_blank'
          rel='noopener noreferrer'
        >
          <ExternalLink className='size-[1.2rem]' />
          <span className='sr-only'>{t('toolbar.view-website')}</span>
        </a>
      </Button>
      <ThemeSwitch />
      <ConfigDrawer />
      <NotificationsMenu />
      <ProfileDropdown />
    </div>
  )
}
