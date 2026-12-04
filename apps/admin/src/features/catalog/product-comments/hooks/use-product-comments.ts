import { useQuery } from '@tanstack/react-query'
import { fetchProductComments } from '../api/product-comments.api'
import { FeatureRoutes } from '../data/routes'
import { type ProductCommentListResponse } from '../data/schema'

/**
 * Moderation queue. `search` is the route search object, so a
 * `filter[product_id]` param scoped from the products table flows through
 * verbatim, alongside the faceted status filter, sort and pagination.
 */
export function useProductCommentsList(search: Record<string, unknown>) {
  return useQuery<ProductCommentListResponse>({
    queryKey: [FeatureRoutes.CACHE_KEY, search],
    queryFn: () => fetchProductComments(search),
  })
}
