import { type ColumnDef } from '@tanstack/react-table'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { DataTableColumnHeader } from '@/components/data-table'
import { LongText } from '@/components/long-text'
import { pickTranslation } from '@/shared/lib/locale'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { Locales } from '../data/routes'
import { statusBadgeVariants } from '../data/data'
import {
  type PostComment,
  type PostCommentListResponse,
  type PostCommentStatus,
} from '../data/schema'
import { DataTableRowActions } from './data-table-row-actions'
import { useFormatDateTime } from '@/shared/hooks/use-format-date-time.ts'

export const Columns = (
  languages: PostCommentListResponse['filter_options']['languages']
): ColumnDef<PostComment>[] => {
  const { tLabel, tStatus } = useAppTranslation(Locales.POST_COMMENT)
  const { t } = useAppTranslation(Locales.SHARED_DATA_TABLE)
  const { formatDateTime } = useFormatDateTime()
  const languagesById = new Map(languages.map((language) => [language.id, language]))

  return [
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && 'indeterminate')
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label={t('columns.aria-select-all')}
          className='translate-y-[2px]'
        />
      ),
      meta: {
        className: cn('max-md:sticky start-0 z-10 rounded-tl-[inherit]'),
      },
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t('columns.aria-select-row')}
          className='translate-y-[2px]'
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: 'id',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tLabel('id')} />
      ),
      cell: ({ row }) => (
        <LongText className='max-w-36 ps-3'>{row.getValue('id')}</LongText>
      ),
      meta: {
        className: cn(
          'drop-shadow-[0_1px_2px_rgb(0_0_0_/_0.1)] dark:drop-shadow-[0_1px_2px_rgb(255_255_255_/_0.1)]',
          'ps-0.5 max-md:sticky start-6 @4xl/content:table-cell @4xl/content:drop-shadow-none'
        ),
      },
      enableHiding: false,
      enableSorting: false,
    },
    {
      accessorKey: 'body',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tLabel('body')} />
      ),
      cell: ({ row }) => (
        <LongText className='max-w-72 ps-3 whitespace-pre-line'>
          {row.getValue('body')}
        </LongText>
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: 'language',
      accessorFn: (row) => {
        const language =
          row.language_id === null ? undefined : languagesById.get(row.language_id)
        return language?.code ?? ''
      },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tLabel('language')} />
      ),
      cell: ({ row }) => {
        const language =
          row.original.language_id === null
            ? undefined
            : languagesById.get(row.original.language_id)

        return (
          <LongText className='max-w-36 ps-3'>
            {language
              ? `${language.native_name || language.name} (${language.code})`
              : '—'}
          </LongText>
        )
      },
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: 'post',
      accessorFn: (row) =>
        pickTranslation(row.post?.translations ?? [])?.title ?? '',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tLabel('post')} />
      ),
      cell: ({ row }) => (
        <LongText className='max-w-36 ps-3'>
          {pickTranslation(row.original.post?.translations ?? [])?.title ??
            '—'}
        </LongText>
      ),
      enableSorting: false,
      enableHiding: true,
    },
    {
      id: 'user',
      accessorFn: (row) => row.user?.name ?? '',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tLabel('user')} />
      ),
      cell: ({ row }) => (
        <LongText className='max-w-36 ps-3'>
          {row.original.user?.name ?? tLabel('anonymous')}
        </LongText>
      ),
      enableSorting: false,
      enableHiding: true,
    },
    {
      accessorKey: 'user_id',
      header: () => null,
      enableHiding: false,
      enableSorting: false,
    },
    {
      accessorKey: 'post_id',
      header: () => null,
      enableHiding: false,
      enableSorting: false,
    },
    {
      accessorKey: 'language_id',
      header: () => null,
      enableHiding: false,
      enableSorting: false,
    },
    {
      accessorKey: 'status',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tLabel('status')} />
      ),
      cell: ({ row }) => {
        const { status } = row.original
        const badgeColor = statusBadgeVariants.get(status as PostCommentStatus)
        return (
          <div className='flex space-x-2'>
            <Badge variant='outline' className={cn(badgeColor)}>
              {tStatus(`status.${row.getValue('status')}`)}
            </Badge>
          </div>
        )
      },
      filterFn: (row, id, value) => {
        return value.includes(row.getValue(id))
      },
      enableHiding: false,
      enableSorting: true,
    },
    {
      accessorKey: 'created_at',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tLabel('created_at')} />
      ),
      cell: ({ row }) => (
        <div className='w-fit ps-2 text-nowrap'>
          {formatDateTime(row.getValue('created_at'))}
        </div>
      ),
      enableHiding: true,
      enableSorting: true,
    },
    {
      id: 'actions',
      cell: DataTableRowActions,
    },
  ]
}
