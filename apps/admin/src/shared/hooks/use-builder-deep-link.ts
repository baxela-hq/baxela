import { useCallback, useState } from 'react'
import { useTenantStore } from '@/stores/tenant-store'
import {
  builderBaseUrl,
  fetchBuilderSsoTicket,
} from '@/shared/lib/builder-url'

/**
 * Opens a builder path in a new tab through the one-time SSO ticket
 * flow: fetch ticket → `${VITE_BUILDER_URL}/sso?ticket=&tenant=&next=`
 * → the builder redeems the ticket and lands on `next`. One ticket
 * per click (single-use). Generalizes the theme-region deep link so
 * the settings theme tab, the pages Design action and the "Open in
 * Page Editor" buttons all share it.
 */
export function useBuilderDeepLink() {
  const { activeTenant } = useTenantStore()
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const openBuilderPath = useCallback(
    async (next: string) => {
      setOpening(true)
      setError(null)
      try {
        const { ticket } = await fetchBuilderSsoTicket()
        const tenant = activeTenant?.id ?? ''
        window.open(
          `${builderBaseUrl}/sso?ticket=${ticket}&tenant=${tenant}&next=${encodeURIComponent(next)}`,
          '_blank',
          'noopener,noreferrer'
        )
      } catch {
        setError('Could not open the editor. Try again.')
      } finally {
        setOpening(false)
      }
    },
    [activeTenant]
  )

  return { openBuilderPath, opening, error, available: builderBaseUrl !== '' }
}
