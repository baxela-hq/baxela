import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { ApiError } from '@/shared/lib/api-error'
import { parseAndToastError } from '@/shared/lib/utils'
import {
  createSlide,
  deleteSlide,
  reorderSlides,
  updateSlide,
} from '../api/slides.api'
import { FeatureRoutes, Locales } from '../data/routes'
import { type CarouselSlide, type CarouselSlideForm, toPayload } from '../data/schema'

/**
 * Create or update a slide (nested under its parent carousel). The API
 * call, success toast and cache invalidation live here; the consuming
 * component only handles UI concerns (close dialog, reset form).
 */
export function useSaveSlide() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.SLIDE)

  return useMutation({
    mutationFn: ({
      carouselId,
      id,
      data,
    }: {
      carouselId: string
      id?: string
      data: CarouselSlideForm
    }) =>
      id
        ? updateSlide(carouselId, id, toPayload(data))
        : createSlide(carouselId, toPayload(data)),
    onSuccess: async (_result, { id }) => {
      toast.success(
        tMessage(`success.record.${id ? 'updated' : 'created'}`, {
          name: tLabel('slide'),
        })
      )
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.CACHE_KEY],
      })
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) parseAndToastError(err)
      else toast.error(tMessage('error.general'))
    },
  })
}

/**
 * Delete a single slide. No list invalidation on purpose — the list
 * refresh still comes from the dialogs host (see components/dialogs.tsx).
 */
export function useDeleteSlide() {
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)

  return useMutation({
    mutationFn: ({ carouselId, slide }: { carouselId: string; slide: CarouselSlide }) =>
      deleteSlide(carouselId, slide.id.toString()),
    onSuccess: (_result, { slide }) => {
      showSubmittedData(slide, tMessage('success.record.deleted_general'))
    },
    onError: (_err: unknown, { slide }) => {
      showSubmittedData(slide, tMessage('error.general'))
    },
  })
}

/**
 * Sequentially delete many slides (each knows its parent carousel). The
 * consuming component wraps mutateAsync in its own toast.promise for
 * loading/success/error feedback.
 */
export function useBulkDeleteSlides() {
  return useMutation({
    mutationFn: async (slides: CarouselSlide[]) => {
      for (const slide of slides) {
        await deleteSlide(slide.carousel_id.toString(), slide.id.toString())
      }
    },
    onError: () => {
      // feedback handled by the toast.promise wrapper in the consuming component
    },
  })
}

/**
 * Persist a new order produced by the sort dialog: one atomic PATCH with
 * the complete ordered id set — the backend renumbers 1..N inside one
 * transaction, so there is no partially-applied window. On error the cache
 * is invalidated too, so the dialog rebuilds from server truth instead of
 * keeping the rejected local order.
 */
export function useReorderSlides() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      carouselId,
      slides,
    }: {
      carouselId: string
      slides: CarouselSlide[]
    }) => reorderSlides(carouselId, slides.map((slide) => slide.id)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.CACHE_KEY],
      })
    },
    onError: async () => {
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.CACHE_KEY],
      })
    },
  })
}
