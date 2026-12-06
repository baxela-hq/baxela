import { useEffect, useMemo, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { Main } from '@/components/layout/main'
import { SkeletonWidget } from '@/components/shared/skeleton-widget'
import { useTenantStore } from '@/stores/tenant-store'
import { fetchBuilderSsoTicket } from '../api/pages.api'

// E2: the builder editor embedded in the panel. The iframe loads the
// builder's /sso route with a freshly minted one-time ticket; the
// builder redeems it server-side and lands on the page editor — no
// second sign-in, the store follows the panel's active tenant.
const route = getRouteApi('/_authenticated/content/pages/$id/edit-layout')

const BUILDER_BASE = (import.meta.env.VITE_BUILDER_URL ?? '').replace(/\/+$/, '')

export function PageLayoutEditor() {
  const { id } = route.useParams()
  const search = route.useSearch() as { lang?: string }
  const language = search.lang || 'en'
  const { activeTenant } = useTenantStore()

  const [ticket, setTicket] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    // One ticket per mount: they are single-use, so a reload mints fresh.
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
  }, [])

  const iframeSrc = useMemo(() => {
    if (!BUILDER_BASE || !ticket) return null
    const next = encodeURIComponent(`/pages/${id}/edit?lang=${language}&embed=1`)
    const tenant = activeTenant?.id ?? ''
    return `${BUILDER_BASE}/sso?ticket=${ticket}&tenant=${tenant}&next=${next}`
  }, [ticket, id, language, activeTenant])

  if (!BUILDER_BASE) {
    return (
      <Main>
        <p className='text-muted-foreground'>
          VITE_BUILDER_URL is not configured — the embedded editor needs the builder app origin.
        </p>
      </Main>
    )
  }

  return (
    <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
      {error ? (
        <p role='alert' className='text-red-500'>
          {error}
        </p>
      ) : null}
      {!iframeSrc ? (
        <SkeletonWidget />
      ) : (
        <iframe
          src={iframeSrc}
          title='Page layout editor'
          className='w-full flex-1 rounded-md border'
          style={{ minHeight: 'calc(100dvh - 160px)' }}
          allow='clipboard-write'
        />
      )}
    </Main>
  )
}
