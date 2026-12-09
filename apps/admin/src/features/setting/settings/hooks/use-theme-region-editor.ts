import { useCallback, useState } from 'react'
import { useTenantStore } from '@/stores/tenant-store'
import { fetchBuilderSsoTicket } from '../api/settings.api'

// Theme composition entry points open the builder's region editor in a
// new browser tab: the one-time SSO ticket establishes identity +
// tenant, and `next` lands on the builder's full-page editor. Editing
// lives where pages and templates are edited — this side keeps only the
// links.

const BUILDER_BASE = (import.meta.env.VITE_BUILDER_URL ?? '').replace(
  /\/+$/,
  ''
)

export type ThemeRegion = 'header' | 'footer' | 'home'

export function useThemeRegionEditor() {
  const { activeTenant } = useTenantStore()
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const open = useCallback(
    async (theme: string, region: ThemeRegion, language: string) => {
      setOpening(true)
      setError(null)
      try {
        // One ticket per click: they are single-use.
        const { ticket } = await fetchBuilderSsoTicket()
        const next = encodeURIComponent(
          `/themes/${theme}/${region}/edit?lang=${language}`
        )
        const tenant = activeTenant?.id ?? ''
        window.open(
          `${BUILDER_BASE}/sso?ticket=${ticket}&tenant=${tenant}&next=${next}`,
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

  return { open, opening, error, available: BUILDER_BASE !== '' }
}
