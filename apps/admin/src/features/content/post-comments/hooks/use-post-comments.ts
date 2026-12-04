import { useQuery } from '@tanstack/react-query'
import { fetchPostComments } from '../api/post-comments.api'
import { FeatureRoutes } from '../data/routes'
import { type PostCommentListResponse } from '../data/schema'

/**
 * The route search object carries status, user, post and language filters
 * alongside sorting and pagination.
 */
export function usePostCommentsList(search: Record<string, unknown>) {
  return useQuery<PostCommentListResponse>({
    queryKey: [FeatureRoutes.CACHE_KEY, search],
    queryFn: () => fetchPostComments(search),
  })
}
