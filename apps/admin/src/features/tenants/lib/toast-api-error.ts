import { toast } from 'sonner'
import { ApiError } from '@/shared/lib/api-error'
import { parseAndToastError } from '@/shared/lib/utils'

/**
 * Surface a mutation error: field-level messages via the shared helper,
 * otherwise the API's top-level message; a non-API failure gets the caller's
 * generic translation (never a new `messages.*` key).
 */
export function toastApiError(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    parseAndToastError(error)
    if (Object.keys(error.errors ?? {}).length === 0) {
      toast.error(error.message)
    }
    return
  }
  toast.error(fallback)
}