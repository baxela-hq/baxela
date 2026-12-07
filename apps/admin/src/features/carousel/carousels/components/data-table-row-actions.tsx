import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type Row } from '@tanstack/react-table'
import { Link2, ListTree, Trash2, UserPen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { type Carousel } from '../data/schema.ts'
import { useCarousels } from './provider.tsx'
import { Locales, FeatureRoutes } from '../data/routes.ts';
import { useAppTranslation } from '@/hooks/useAppTranslation';
import { useNavigate } from '@tanstack/react-router'
import { hasPermission } from '@/shared/hooks/use-permissions'

type DataTableRowActionsProps = {
  row: Row<Carousel>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const { setOpen, setCurrentRow } = useCarousels()
  const navigate = useNavigate()
  const { tAction } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.CAROUSEL)

  // The list permission never implies the others — each action checks its
  // own (the backend stays authoritative).
  const canUpdate = hasPermission('carousel.admin.carousels.update')
  const canDelete = hasPermission('carousel.admin.carousels.delete')
  const canSeeSlides = hasPermission('carousel.admin.slides.list')
  const canReorder = hasPermission('carousel.admin.slides.reorder')

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant='ghost'
            className='flex h-8 w-8 p-0 data-[state=open]:bg-muted'
          >
            <DotsHorizontalIcon className='h-4 w-4' />
            <span className='sr-only'>Open menu</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-[160px]'>
          {canUpdate && (
            <>
              <DropdownMenuItem
                onClick={() => {
                  setCurrentRow(row.original)
                  setOpen('edit')
                }}
              >
                {tAction('edit')}
                <DropdownMenuShortcut>
                  <UserPen size={16} />
                </DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          {canSeeSlides && (
            <>
              <DropdownMenuItem
                onClick={() => {
                  const redirectUrl = FeatureRoutes.SLIDES.replace('$id', row.original.id.toString())
                  navigate({ to: redirectUrl })
                }}
              >
                {tLabel('slides')}
                <DropdownMenuShortcut>
                  <Link2 size={16} />
                </DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          {canReorder && (
            <>
              <DropdownMenuItem
                onClick={() => {
                  setCurrentRow(row.original)
                  setOpen('sort')
                }}
              >
                {tLabel('sort')}
                <DropdownMenuShortcut>
                  <ListTree size={16} />
                </DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          {canDelete && (
            <DropdownMenuItem
              onClick={() => {
                setCurrentRow(row.original)
                setOpen('delete')
              }}
              className='text-red-500!'
            >
              {tAction('delete')}
              <DropdownMenuShortcut>
                <Trash2 size={16} />
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
