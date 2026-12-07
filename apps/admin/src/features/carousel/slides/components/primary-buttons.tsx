import { ArrowLeftIcon, ListCheckIcon, ListTree, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button';
import { useSlides } from './provider.tsx';
import { FeatureRoutes, Locales } from '../data/routes'
import { useNavigate } from '@tanstack/react-router';
import { useAppTranslation } from '@/hooks/useAppTranslation';
import { hasPermission } from '@/shared/hooks/use-permissions'

export function PrimaryButtons() {
  const { setOpen } = useSlides()
  const navigate = useNavigate()
  const { tAction } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.SLIDE)

  const canCreate = hasPermission('carousel.admin.slides.create')
  const canReorder = hasPermission('carousel.admin.slides.reorder')

  return (
    <div className='flex gap-2'>
      <Button
        variant='outline'
        className='space-x-1'
        onClick={() => navigate({ to: FeatureRoutes.CAROUSELS })}
      >
        <ArrowLeftIcon size={16} />
        <span>{tLabel("carousels")}</span>
        <ListCheckIcon size={18} />
      </Button>
      {canReorder && (
        <Button
          variant='outline'
          className='space-x-1'
          onClick={() => setOpen('sort')}
        >
          <span>{tLabel('sort')}</span>
          <ListTree size={18} />
        </Button>
      )}
      {canCreate && (
        <Button className='space-x-1' onClick={() => setOpen('add')}>
          <span>{tAction('create')}</span> <Plus size={18} />
        </Button>
      )}
    </div>
  )
}
