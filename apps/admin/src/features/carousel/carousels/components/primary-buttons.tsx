import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button';
import { useCarousels } from './provider.tsx';
import {  Locales } from '../data/routes'
import { useAppTranslation } from '@/hooks/useAppTranslation';
import { hasPermission } from '@/shared/hooks/use-permissions'

export function PrimaryButtons() {
  const { setOpen } = useCarousels()
  const { tAction } = useAppTranslation(Locales.SHARED_COMMON)
  const canCreate = hasPermission('carousel.admin.carousels.create')

  return (
    <div className='flex gap-2'>
      {canCreate && (
        <Button className='space-x-1' onClick={() => setOpen('add')}>
          <span>{tAction('create')}</span> <Plus size={18} />
        </Button>
      )}
    </div>
  )
}
