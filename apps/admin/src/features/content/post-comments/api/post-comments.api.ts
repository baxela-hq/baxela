import { deleteRequest, getRequest, patchRequest, postRequest } from '@/shared/lib/api-client'
import {
  type PostComment,
  type PostCommentForm,
  type PostCommentListResponse,
  type PostCommentReplyRequest,
} from '../data/schema'

const BASE_URL = 'content/admin/post-comments'

export function fetchPostComments(queryParams = {}) {
  return getRequest<PostCommentListResponse>(BASE_URL, queryParams)
}

export function createPostComment(request: PostCommentReplyRequest): Promise<PostComment> {
  return postRequest<PostComment, PostCommentReplyRequest>(BASE_URL, request)
}

// the API patches every field of the record, so the full payload is sent
export function updatePostComment(id: string, data: PostCommentForm): Promise<PostComment> {
  return patchRequest<PostComment, PostCommentForm>(`${BASE_URL}/${id}`, data)
}

export function deletePostComment(id: string) {
  return deleteRequest(`${BASE_URL}/${id}`)
}
