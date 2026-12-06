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
import { builderUrlForPage } from '@/shared/lib/builder-url'

type DataTableRowActionsProps = {
  row: Row<Page>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const { setOpen, setCurrentRow } = usePages()
  const navigate = useNavigate()
  const { tAction } = useAppTranslation(Locales.SHARED_COMMON)
  const setHomePage = useSetHomePage()

  // "Open in Builder" (plan §10.3): only rendered when VITE_BUILDER_URL
  // is configured; targets the panel-language layout, else the first.
  const uiLanguage = i18n.resolvedLanguage?.split('-')[0]
  const builderTranslation =
    row.original.translations.find((item) => item.language === uiLanguage) ??
    row.original.translations[0]
  const builderUrl = builderTranslation
    ? builderUrlForPage(row.original.id, builderTranslation.language)
    : undefined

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
          {/* E2: the embedded editor (SSO ticket → builder iframe). */}
          <DropdownMenuItem
            onClick={() => {
              const language = builderTranslation?.language ?? 'en'
              navigate({
                to: `/content/pages/${row.original.id}/edit-layout`,
                search: { lang: language },
              })
            }}
          >
            {tAction('edit_layout')}
            <DropdownMenuShortcut>
              <LayoutTemplate size={16} />
            </DropdownMenuShortcut>
          </DropdownMenuItem>
          <StorefrontLinkItem
            translations={row.original.translations}
            path={(slug) => `/pages/${encodeURIComponent(slug)}`}
            enabled={row.original.status === 'published'}
          />
          {builderUrl ? (
            <DropdownMenuItem asChild>
              <a href={builderUrl} target='_blank' rel='noopener noreferrer'>
                {tAction('open_in_builder')}
                <DropdownMenuShortcut>
                  <LayoutTemplate size={16} />
                </DropdownMenuShortcut>
              </a>
            </DropdownMenuItem>
          ) : null}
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
