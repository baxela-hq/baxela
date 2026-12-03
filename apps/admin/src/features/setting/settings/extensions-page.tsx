import { Header } from '@/components/layout/header'
import { HeaderActions } from '@/components/layout/header-actions'
import { Search } from '@/components/search'
import { Main } from '@/components/layout/main'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { ExtensionsSection, UpdatesSection } from './components/extensions-tab'
import { Locales } from './data/routes'

/**
 * Platform extension management (marketplace P5.1/P5.3) — super-admin only.
 * Extension install/enable/disable is installation-wide (P3), so it no
 * longer lives in a store's settings; the backend routes are reserved for
 * the platform super-admin (`core.tenancy.super_admin_only_routes`, row 62).
 * Payment-driver credentials remain per-store in Settings → Payments.
 */
export function ExtensionsPage() {
  const { t } = useAppTranslation(Locales.SETTING)

  return (
    <>
      <Header fixed>
        <Search />
        <HeaderActions />
      </Header>
      <Main>
        <h1 className='mb-6 text-2xl font-bold tracking-tight'>
          {t('extensions.title')}
        </h1>
        <div className='grid gap-6'>
          <ExtensionsSection />
          <UpdatesSection />
        </div>
      </Main>
    </>
  )
}