import { useQuery } from '@tanstack/react-query'
import type { PaginatedResponse } from '@/shared/types/common.types'
import { fetchCarousels, fetchOneCarousel } from '../api/carousels.api'
import { FeatureRoutes } from '../data/routes'
import { type Carousel } from '../data/schema'

/** Paginated menus list (server-side pagination/filter/sort via URL search). */
export function useCarouselsList(search: Record<string, unknown>) {
  return useQuery<PaginatedResponse<Carousel>>({
    queryKey: [FeatureRoutes.CACHE_KEY, search],
    queryFn: () => fetchCarousels(search),
    // placeholderData: (prev) => prev,
  })
}

/** Single carousel by id (parent lookup on the slides page). */
export function useOneCarousel(id: string) {
  return useQuery<Carousel>({
    queryKey: [FeatureRoutes.CACHE_KEY, 'single', id],
    queryFn: () => fetchOneCarousel(id),
    // placeholderData: (prev) => prev,
  })
}
