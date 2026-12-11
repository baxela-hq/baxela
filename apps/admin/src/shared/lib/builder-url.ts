import { postRequest } from '@/shared/lib/api-client'
import type { SingleResponse } from '@/shared/types/common.types'

const BUILDER_BASE = (
  import.meta.env.VITE_BUILDER_URL ?? ''
).replace(/\/+$/, '')

/** The configured builder origin ('' when VITE_BUILDER_URL is unset). */
export const builderBaseUrl = BUILDER_BASE

/**
 * Mints a one-time builder SSO ticket. Tickets are single-use and
 * short-lived — fetch one per editor open, never cache or reuse.
 */
export async function fetchBuilderSsoTicket(): Promise<{
  ticket: string
  expires_in: number
}> {
  const { data } = await postRequest<
    SingleResponse<{ ticket: string; expires_in: number }>,
    Record<string, never>
  >('auth/admin/sso/builder-ticket', {})
  return data
}

