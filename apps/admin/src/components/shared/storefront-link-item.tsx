import { ExternalLink } from 'lucide-react'
import i18n from '@/i18n'
import {
  DropdownMenuItem,
  DropdownMenuShortcut,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { storefrontUrlForDomain } from '@/shared/lib/storefront-url'
import { useTenantStore } from '@/stores/tenant-store'

export type StorefrontTranslation = {
  language: string
  slug: string | null
}

type StorefrontLinkItemProps = {
  translations?: StorefrontTranslation[] | null
  /** Storefront path within a locale, e.g. `(slug) => `/pages/${slug}`` */
  path: (slug: string) => string
  /** Whether the entity is publicly reachable. */
  enabled?: boolean
}

/**
 * Row-action item that opens the entity on its storefront in a new tab.
 * Drafts (and future-scheduled posts) render disabled: the public API does
 * not serve them, so the link would 404. The URL uses the active tenant's
 * verified domain, matching the header's storefront link.
 */
export function StorefrontLinkItem({
  translations,
  path,
  enabled = true,
}: StorefrontLinkItemProps) {
  const { tAction } = useAppTranslation('shared/common')
  const { activeTenant } = useTenantStore()

  // Prefer the translation matching the panel language, else the first one.
  const uiLanguage = i18n.resolvedLanguage?.split('-')[0]
  const translation =
    translations?.find((item) => item.language === uiLanguage) ??
    translations?.[0]
  const slug = translation?.slug?.trim()

  const content = (children: React.ReactNode) => (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side='right'>
        {tAction('view_on_storefront_full')}
      </TooltipContent>
    </Tooltip>
  )

  if (!enabled || !translation || !slug) {
    return content(
      <DropdownMenuItem disabled>
        {tAction('view_on_storefront')}
        <DropdownMenuShortcut>
          <ExternalLink size={16} />
        </DropdownMenuShortcut>
      </DropdownMenuItem>,
    )
  }

  const base = storefrontUrlForDomain(activeTenant?.domains?.[0] ?? null)
  const href = `${base}/${translation.language}${path(slug)}`

  return content(
    <DropdownMenuItem asChild>
      <a href={href} target='_blank' rel='noopener noreferrer'>
        {tAction('view_on_storefront')}
        <DropdownMenuShortcut>
          <ExternalLink size={16} />
        </DropdownMenuShortcut>
      </a>
    </DropdownMenuItem>,
  )
}