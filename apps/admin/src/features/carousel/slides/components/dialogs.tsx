import { DeleteDialog } from './delete-dialog.tsx';
import { useSlides } from './provider.tsx';
import { useQueryClient } from '@tanstack/react-query'
import { FeatureRoutes } from '../data/routes.ts'
import { MutateDrawer } from './mutate-drawer.tsx'
import { SortDialog } from './sort-dialog.tsx'

type DialogProps= {
  carouselId: string
}
export function Dialogs({carouselId}: DialogProps) {
  const { open, setOpen, currentRow, setCurrentRow } = useSlides()
  const queryClient = useQueryClient()

  return (
    <>
      <MutateDrawer
        key='slide-create'
        open={open === 'add'}
        onOpenChange={() => setOpen('add')}
        carouselId={carouselId}
      />

      {currentRow && (
        <>

          <MutateDrawer
            key={`slide-update-${currentRow.id}`}
            open={open === 'edit'}
            onOpenChange={() => {
              setOpen('edit')
              setTimeout(() => {
                setCurrentRow(null)
              }, 500)
            }}
            currentRow={currentRow}
            carouselId={carouselId}
          />


          <DeleteDialog
            key={`slide-delete-${currentRow.id}`}
            open={open === 'delete'}
            onOpenChange={() => {
              setOpen('delete')
              setTimeout(async () => {
                setCurrentRow(null)
                await queryClient.invalidateQueries({ queryKey: [FeatureRoutes.CACHE_KEY] })
              }, 500)
            }}
            currentRow={currentRow}
            carouselId={carouselId}
          />
        </>
      )}

      <SortDialog
        key={`slides-sort-${carouselId}`}
        open={open === 'sort'}
        onOpenChange={() => setOpen('sort')}
        carouselId={carouselId}
      />
    </>
  )
}
