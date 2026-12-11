import { LayoutTemplate, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button';
import { useNavigate } from '@tanstack/react-router'
import { FeatureRoutes, Locales } from '../data/routes.ts'
import { useAppTranslation } from '@/hooks/useAppTranslation';
import { useBuilderDeepLink } from '@/shared/hooks/use-builder-deep-link';

export function PrimaryButtons() {
  const navigate = useNavigate()
  const { tAction } = useAppTranslation(Locales.SHARED_COMMON)
  const { openBuilderPath, opening, available } = useBuilderDeepLink()

  return (
    <div className='flex gap-2'>
      {available ? (
        <Button
          type='button'
          variant='outline'
          className='space-x-1'
          disabled={opening}
          onClick={() => void openBuilderPath('/site?p=blog.post')}
        >
          <LayoutTemplate size={16} />
          <span>{tAction('open_in_page_editor')}</span>
        </Button>
      ) : null}
      <Button className='space-x-1' onClick={() => navigate({ to: FeatureRoutes.CREATE }) }>
        <span>{tAction('create')}</span> <Plus size={18} />
      </Button>
    </div>
  )
}
