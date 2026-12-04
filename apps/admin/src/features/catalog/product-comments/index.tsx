import { getRouteApi } from '@tanstack/react-router'
import { ArrowLeftIcon, ListCheckIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Search } from '@/components/search'
import { SkeletonWidget as SkeletonWidgetFromFile } from '@/components/shared/skeleton-widget'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { DataTable } from './components/data-table'
import { Dialogs } from './components/dialogs'
import { Provider } from './components/provider'
import { Locales } from './data/routes'
import { useProductCommentsList } from './hooks/use-product-comments'
import { HeaderActions } from '@/components/layout/header-actions'

const route = getRouteApi('/_authenticated/catalog/product-comments/')

export function ProductComments() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { tPageTitle } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.PRODUCT_COMMENT)
  const { t: tLayout } = useAppTranslation('shared/layout')
  const entityName = {
    singular: tLabel('comment'),
    plural: tLabel('comments'),
  }

  const { data, isLoading, isSuccess } = useProductCommentsList(search)

  return (
    <Provider>
      <Header fixed>
        <Search />
        <HeaderActions />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>
              {tPageTitle('index.title', { entity: entityName.singular })}
            </h2>
            <p className='text-muted-foreground'>
              {tPageTitle('index.subtitle', {
                entity: entityName.plural.toLowerCase(),
              })}
            </p>
          </div>
          <div className='flex gap-2'>
            <Button
              variant='outline'
              className='space-x-1'
              onClick={() => navigate({ to: '/catalog/products' })}
            >
              <ArrowLeftIcon size={16} />
              <span>{tLayout('sidebar.products')}</span>
              <ListCheckIcon size={18} />
            </Button>
          </div>
        </div>
        {isLoading && <SkeletonWidgetFromFile />}
        {isSuccess && <DataTable data={data} search={search} navigate={navigate} />}
      </Main>

      <Dialogs />
    </Provider>
  )
}
