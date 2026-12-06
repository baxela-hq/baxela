import { getRouteApi } from '@tanstack/react-router';
import { Header } from '@/components/layout/header';
import { Main } from '@/components/layout/main';
import { Search } from '@/components/search'
import { SkeletonWidget as SkeletonWidgetFromFile } from '@/components/shared/skeleton-widget'
import { Locales } from './data/routes.ts';
import { Dialogs } from './components/dialogs.tsx';
import { PrimaryButtons } from './components/primary-buttons.tsx';
import { Provider } from './components/provider.tsx';
import { DataTable } from './components/data-table.tsx';
import { useSlidesList } from './hooks/use-slides';
import { useOneCarousel } from '../carousels/hooks/use-carousels';
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { pickTranslation } from '@/shared/lib/locale.ts';
import { HeaderActions } from '@/components/layout/header-actions'

const route = getRouteApi('/_authenticated/carousel/slides/$id/')

export function Slides() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { id } = route.useParams()
  const { tPageTitle } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.SLIDE)
  const entityName = {
    singular: tLabel("slide"),
    plural: tLabel("slides")
  };

  const {data, isLoading, isSuccess} = useSlidesList(id, search);

  const {data: carouselData, isSuccess: carouselIsSuccess} = useOneCarousel(id);

  // Safe read: pickTranslation falls back to the default language instead
  // of indexing a possibly-missing translation directly.
  const carouselTitle =
    carouselIsSuccess && carouselData
      ? pickTranslation(carouselData.translations)?.title
      : undefined;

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
              {tPageTitle("index.title", {entity: entityName.singular})}
              {' '} {carouselTitle}
            </h2>
            <p className='text-muted-foreground'>
              {tPageTitle("index.subtitle", {entity: entityName.plural.toLowerCase()})}
            </p>
          </div>
          <PrimaryButtons />
        </div>
        {isLoading &&  <SkeletonWidgetFromFile />}
        {isSuccess && <DataTable data={data} search={search} navigate={navigate} />}
      </Main>

      <Dialogs carouselId={id} />
    </Provider>
  )
}
