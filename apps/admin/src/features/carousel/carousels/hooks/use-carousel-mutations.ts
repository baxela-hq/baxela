import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { ApiError } from '@/shared/lib/api-error'
import { parseAndToastError } from '@/shared/lib/utils'
import {
  createCarousel,
  deleteCarousel,
  updateCarousel,
} from '../api/carousels.api'
import { FeatureRoutes, Locales } from '../data/routes'
import { type Carousel, type CarouselForm } from '../data/schema'

/**
 * Create or update a carousel. The API call, success toast and cache
 * invalidation live here; the consuming component only handles UI concerns
 * (close dialog, reset form) in its per-call onSuccess.
 */
export function useSaveCarousel() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.CAROUSEL)

  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: CarouselForm }) =>
      id ? updateCarousel(id, data) : createCarousel(data),
    onSuccess: async (_result, { id }) => {
      toast.success(
        tMessage(`success.record.${id ? 'updated' : 'created'}`, {
          name: tLabel('carousel'),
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
 * Delete a single carousel. No list invalidation on purpose — the list
 * refresh still comes from the dialogs host (see components/dialogs.tsx).
 */
export function useDeleteCarousel() {
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)

  return useMutation({
    mutationFn: (carousel: Carousel) => deleteCarousel(carousel.id.toString()),
    onSuccess: (_result, carousel) => {
      showSubmittedData(carousel, tMessage('success.record.deleted_general'))
    },
    onError: (_err: unknown, carousel: Carousel) => {
      showSubmittedData(carousel, tMessage('error.general'))
    },
  })
}

/**
 * Sequentially delete many carousels. The consuming component wraps
 * mutateAsync in its own toast.promise for loading/success/error feedback.
 */
export function useBulkDeleteCarousels() {
  return useMutation({
    mutationFn: async (carousels: Carousel[]) => {
      for (const carousel of carousels) {
        await deleteCarousel(carousel.id.toString())
      }
    },
    onError: () => {
      // feedback handled by the toast.promise wrapper in the consuming component
    },
  })
}
