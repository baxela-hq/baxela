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
import { usePostCommentsList } from './hooks/use-post-comments'
import { HeaderActions } from '@/components/layout/header-actions'

const route = getRouteApi('/_authenticated/content/post-comments/')

export function PostComments() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { tPageTitle } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.POST_COMMENT)
  const { t: tLayout } = useAppTranslation('shared/layout')
  const entityName = {
    singular: tLabel('comment'),
    plural: tLabel('comments'),
  }

  const { data, isLoading, isSuccess } = usePostCommentsList(search)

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
              onClick={() => navigate({ to: '/content/posts' })}
            >
              <ArrowLeftIcon size={16} />
              <span>{tLayout('sidebar.posts')}</span>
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
