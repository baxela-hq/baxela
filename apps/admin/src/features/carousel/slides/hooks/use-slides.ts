import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { PaginatedResponse } from '@/shared/types/common.types'
import { fetchSlides } from '../api/slides.api'
import { FeatureRoutes } from '../data/routes'
import { type CarouselSlide } from '../data/schema'

/** Paginated slides list of one parent carousel (nested resource). */
export function useSlidesList(
  carouselId: string,
  search: Record<string, unknown>
) {
  return useQuery<PaginatedResponse<CarouselSlide>>({
    queryKey: [FeatureRoutes.CACHE_KEY, carouselId, search],
    queryFn: () => fetchSlides(carouselId, search),
    // placeholderData: (prev) => prev,
  })
}

/**
 * All slides of one carousel in a single large fetch. Used by the sort
 * dialog, which always orders the complete set — never a filtered subset.
 * Memoized so the array identity is stable between renders.
 */
export function useSlidesAll(carouselId: string): CarouselSlide[] {
  const { data } = useQuery<PaginatedResponse<CarouselSlide>>({
    queryKey: [FeatureRoutes.CACHE_KEY, carouselId, 'all'],
    queryFn: () => fetchSlides(carouselId, { per_page: 1000 }),
    enabled: Boolean(carouselId),
  })
  return useMemo(() => data?.data ?? [], [data])
}
