import { useEffect, useMemo, useState } from 'react'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { SkeletonWidget } from '@/components/shared/skeleton-widget'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useTenantStore } from '@/stores/tenant-store'
import { Locales } from '../data/routes'
import { fetchBuilderSsoTicket } from '../api/settings.api'

// Theme composition: one builder editor for a block theme's region,
// embedded through the same E2 ticket flow as the page editor — the
// one-time ticket establishes identity + tenant; every editor call
// still passes the builder permissions. The region's language starts
// from the store's default and can be switched in the builder.

const BUILDER_BASE = (import.meta.env.VITE_BUILDER_URL ?? '').replace(
  /\/+$/,
  ''
)

export type ThemeRegion = 'header' | 'footer' | 'home'

const REGION_PATH: Record<ThemeRegion, string> = {
  header: 'header',
  footer: 'footer',
  home: 'home',
}

export function ThemeLayoutEditor({
  theme,
  region,
  language,
  open,
  onOpenChange,
}: {
  theme: string
  region: ThemeRegion
  language: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { tLabel } = useAppTranslation(Locales.SETTING)
  const { activeTenant } = useTenantStore()

  const [ticket, setTicket] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setTicket(null)
    setError(null)
    // One ticket per open: they are single-use, so reopening mints fresh.
    fetchBuilderSsoTicket()
      .then((issued) => {
        if (!cancelled) setTicket(issued.ticket)
      })
      .catch(() => {
        if (!cancelled) setError('Could not open the editor. Try again.')
      })
    return () => {
      cancelled = true
    }
  }, [open])

  const iframeSrc = useMemo(() => {
    if (!BUILDER_BASE || !ticket) return null
    const next = encodeURIComponent(
      `/themes/${theme}/${REGION_PATH[region]}/edit?lang=${language}&embed=1`
    )
    const tenant = activeTenant?.id ?? ''
    return `${BUILDER_BASE}/sso?ticket=${ticket}&tenant=${tenant}&next=${next}`
  }, [ticket, theme, region, language, activeTenant])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='flex h-[90dvh] max-w-6xl flex-col gap-4 p-4 sm:p-6'>
        <DialogHeader>
          <DialogTitle>
            {tLabel(`themes.customize.${region}`)} — {theme}
          </DialogTitle>
          <DialogDescription>
            {tLabel('themes.customize.description')}
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p role='alert' className='text-red-500'>
            {error}
          </p>
        ) : !iframeSrc ? (
          <SkeletonWidget />
        ) : (
          <iframe
            src={iframeSrc}
            title={`Theme ${region} editor`}
            className='w-full flex-1 rounded-md border'
            allow='clipboard-write'
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
