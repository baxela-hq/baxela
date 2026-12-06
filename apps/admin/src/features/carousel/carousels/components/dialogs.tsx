import { DeleteDialog } from './delete-dialog.tsx';
import { useCarousels } from './provider.tsx';
import { useQueryClient } from '@tanstack/react-query'
import { FeatureRoutes } from '../data/routes.ts'
import { MutateDrawer } from './mutate-drawer.tsx'
import { SortDialog } from '@/features/carousel/slides/components/sort-dialog.tsx'


export function Dialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useCarousels()
  const queryClient = useQueryClient()

  return (
    <>
      <MutateDrawer
        key='carousel-create'
        open={open === 'add'}
        onOpenChange={() => setOpen('add')}
      />

      {currentRow && (
        <>

          <MutateDrawer
            key={`carousel-update-${currentRow.id}`}
            open={open === 'edit'}
            onOpenChange={() => {
              setOpen('edit')
              setTimeout(() => {
                setCurrentRow(null)
              }, 500)
            }}
            currentRow={currentRow}
          />

          <SortDialog
            key={`carousel-sort-${currentRow.id}`}
            open={open === 'sort'}
            onOpenChange={() => {
              setOpen('sort')
              setTimeout(() => {
                setCurrentRow(null)
              }, 500)
            }}
            carouselId={currentRow.id.toString()}
          />

          <DeleteDialog
            key={`carousel-delete-${currentRow.id}`}
            open={open === 'delete'}
            onOpenChange={() => {
              setOpen('delete')
              setTimeout(async () => {
                setCurrentRow(null)
                await queryClient.invalidateQueries({ queryKey: [FeatureRoutes.CACHE_KEY] })
              }, 500)
            }}
            currentRow={currentRow}
          />
        </>
      )}
    </>
  )
}
