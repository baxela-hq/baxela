import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type Row } from '@tanstack/react-table'
import { Home, LayoutTemplate, Trash2, UserPen } from 'lucide-react'
import i18n from '@/i18n'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { type Page } from '../data/schema'
import { usePages } from './provider.tsx'
import { useSetHomePage } from '../hooks/use-page-mutations'
import { useNavigate } from '@tanstack/react-router'
import { FeatureRoutes, Locales } from '../data/routes.ts'
import { useAppTranslation } from '@/hooks/useAppTranslation';
import { StorefrontLinkItem } from '@/components/shared/storefront-link-item'
import { useBuilderDeepLink } from '@/shared/hooks/use-builder-deep-link'

type DataTableRowActionsProps = {
  row: Row<Page>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const { setOpen, setCurrentRow } = usePages()
  const navigate = useNavigate()
  const { tAction } = useAppTranslation(Locales.SHARED_COMMON)
  const setHomePage = useSetHomePage()

  // "Design": opens the page in the builder's full-site editor
  // (/site) in a new tab via the SSO deep link — only rendered when
  // VITE_BUILDER_URL is configured; targets the panel-language
  // layout, else the first translation.
  const uiLanguage = i18n.resolvedLanguage?.split('-')[0]
  const builderTranslation =
    row.original.translations.find((item) => item.language === uiLanguage) ??
    row.original.translations[0]
  const { openBuilderPath, opening, available: builderAvailable } =
    useBuilderDeepLink()

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant='ghost'
            className='flex h-8 w-8 p-0 data-[state=open]:bg-muted'
          >
            <DotsHorizontalIcon className='h-4 w-4' />
            <span className='sr-only'>Open menu</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-[190px]'>
          <DropdownMenuItem
            onClick={() => {
              const redirectUrl = FeatureRoutes.EDIT.replace('$id', row.original.id.toString())
              navigate({ to: redirectUrl })
            }}
          >
            {tAction('edit')}
            <DropdownMenuShortcut>
              <UserPen size={16} />
            </DropdownMenuShortcut>
          </DropdownMenuItem>
          {builderAvailable ? (
            <DropdownMenuItem
              disabled={opening}
              onClick={() =>
                void openBuilderPath(
                  `/site?p=page&id=${row.original.id}&lang=${builderTranslation?.language ?? 'en'}`
                )
              }
            >
              {tAction('design')}
              <DropdownMenuShortcut>
                <LayoutTemplate size={16} />
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          ) : null}
          <StorefrontLinkItem
            translations={row.original.translations}
            path={(slug) => `/pages/${encodeURIComponent(slug)}`}
            enabled={row.original.status === 'published'}
          />
          {/* E1: flips the designation through the dedicated endpoint; the
              label flips with the row's current flag. */}
          <DropdownMenuItem
            onClick={() =>
              setHomePage.mutate({
                id: row.original.id,
                isHome: !row.original.is_home,
              })
            }
            disabled={setHomePage.isPending}
          >
            {tAction(row.original.is_home ? 'unset_homepage' : 'set_as_homepage')}
            <DropdownMenuShortcut>
              <Home size={16} />
            </DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              setCurrentRow(row.original)
              setOpen('delete')
            }}
            className='text-red-500!'
          >
            {tAction('delete')}
            <DropdownMenuShortcut>
              <Trash2 size={16} />
            </DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
