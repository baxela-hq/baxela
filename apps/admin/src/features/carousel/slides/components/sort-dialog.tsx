import { useState } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { pickTranslation } from '@/shared/lib/locale.ts'
import { useSlidesAll } from '../hooks/use-slides'
import { useReorderSlides } from '../hooks/use-slide-mutations'
import { type CarouselSlide } from '../data/schema'
import { Locales } from '../data/routes'

type SortDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  carouselId: string
}

function SortableItem({ slide }: { slide: CarouselSlide }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: slide.id })

  const title = pickTranslation(slide.translations)?.title || `#${slide.id}`

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'flex items-center gap-2 rounded-md border bg-background px-2 py-1.5',
        isDragging && 'z-10 shadow-md'
      )}
    >
      <button
        type='button'
        className='flex size-6 shrink-0 cursor-grab items-center justify-center text-muted-foreground hover:text-foreground'
        {...attributes}
        {...listeners}
      >
        <GripVertical size={16} />
      </button>
      <span className='truncate text-sm font-medium'>{title}</span>
      <span className='truncate text-xs text-muted-foreground'>
        {slide.url ?? ''}
      </span>
    </div>
  )
}

/**
 * Drag-and-drop reordering of one carousel's slides. Slides are flat (no
 * nesting), the dialog always loads the complete set — never a filtered
 * subset — and saving is a single atomic PATCH: the backend renumbers the
 * full set 1..N inside one transaction, so a failure leaves the stored
 * order untouched and the invalidation rebuilds this dialog from server
 * truth.
 */
export function SortDialog({ open, onOpenChange, carouselId }: SortDialogProps) {
  const { tAction, tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.SLIDE)

  const slides = useSlidesAll(carouselId)
  const [order, setOrder] = useState<CarouselSlide[]>(() => [...slides])

  const reorder = useReorderSlides()

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  // Rebuild the local order when fresh data arrives or the dialog reopens
  // (adjusting state during render instead of in an effect).
  const [prevSlides, setPrevSlides] = useState(slides)
  const [prevOpen, setPrevOpen] = useState(open)
  if (slides !== prevSlides) {
    setPrevSlides(slides)
    setOrder([...slides])
  }
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) setOrder([...slides])
  }

  const changed =
    order.length !== slides.length ||
    order.some((slide, index) => slides[index]?.id !== slide.id)

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const from = order.findIndex((slide) => slide.id === active.id)
    const to = order.findIndex((slide) => slide.id === over.id)
    if (from === -1 || to === -1) return

    setOrder((current) => arrayMove(current, from, to))
  }

  const handleSave = () => {
    if (!changed) return

    toast.promise(reorder.mutateAsync({ carouselId, slides: order }), {
      loading: tLabel('sorting'),
      success: () => {
        onOpenChange(false)
        return tMessage('success.record.updated', { name: tLabel('slides') })
      },
      error: tMessage('error.general'),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>{tLabel('sort_slides')}</DialogTitle>
          <DialogDescription>{tLabel('sort_help')}</DialogDescription>
        </DialogHeader>

        <div className='max-h-[60vh] overflow-y-auto pe-1'>
          {slides.length === 0 ? (
            <p className='py-8 text-center text-sm text-muted-foreground'>
              {tLabel('no_slides')}
            </p>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onDragEnd}
            >
              <SortableContext
                items={order.map((slide) => slide.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className='space-y-1'>
                  {order.map((slide) => (
                    <SortableItem key={slide.id} slide={slide} />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>

        <DialogFooter className='gap-2'>
          <Button
            onClick={handleSave}
            disabled={!changed || reorder.isPending}
          >
            {tAction('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
