import { useState } from 'react'
import {
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { Cross2Icon } from '@radix-ui/react-icons'
import { cn } from '@/lib/utils'
import { type NavigateFn, useTableUrlState } from '@/hooks/use-table-url-state'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DataTableFacetedFilter,
  DataTablePagination,
  DataTableViewOptions,
} from '@/components/data-table'
import { type ProductCommentListResponse } from '../data/schema'
import { DataTableBulkActions } from './data-table-bulk-actions'
import { Columns } from './columns'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { Locales } from '../data/routes'
import { pickTranslation } from '@/shared/lib/locale'

type DataTableProps = {
  data: ProductCommentListResponse
  search: Record<string, unknown>
  navigate: NavigateFn
}

export function DataTable({ data, search, navigate }: DataTableProps) {
  // Local UI-only states
  const [rowSelection, setRowSelection] = useState({})
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    created_at: false,
    user_id: false,
    product_id: false,
  })

  const { tLabel, tStatus } = useAppTranslation(Locales.PRODUCT_COMMENT)
  const { t: tDataTable } = useAppTranslation(Locales.SHARED_DATA_TABLE)
  const columns = Columns(data.filter_options.languages)
  const serializeIds = (value: unknown) =>
    Array.isArray(value) ? value.map(String).join(',') : ''
  const deserializeIds = (value: unknown) => {
    const values = Array.isArray(value)
      ? value
      : typeof value === 'string' || typeof value === 'number'
        ? String(value).split(',')
        : []

    return values.map(String).filter(Boolean)
  }

  const {
    columnFilters,
    onColumnFiltersChange,
    pagination,
    onPaginationChange,
    sorting,
    onSortingChange,
  } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 10 },
    globalFilter: { enabled: false },
    columnFilters: [
      { columnId: 'status', searchKey: 'filter[status]', type: 'array' },
      {
        columnId: 'user_id',
        searchKey: 'filter[user_id]',
        type: 'array',
        serialize: serializeIds,
        deserialize: deserializeIds,
      },
      {
        columnId: 'product_id',
        searchKey: 'filter[product_id]',
        type: 'array',
        serialize: serializeIds,
        deserialize: deserializeIds,
      },
      {
        columnId: 'language_id',
        searchKey: 'filter[language_id]',
        type: 'array',
        serialize: serializeIds,
        deserialize: deserializeIds,
      },
    ],
    sorting: { key: 'sort' },
  })

  const table = useReactTable({
    data: data.data,
    columns,
    pageCount: data.meta.last_page,
    manualPagination: true,
    manualFiltering: true,
    manualSorting: true,
    state: {
      sorting,
      pagination,
      rowSelection,
      columnFilters,
      columnVisibility,
    },
    onPaginationChange,
    onColumnFiltersChange,
    onSortingChange,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
  })

  const isFiltered = table.getState().columnFilters.length > 0
  const userOptions = data.filter_options.users
    .map((user) => {
      const name = user.name?.trim()
      return {
        label: name ? `${name} (#${user.id})` : `#${user.id}`,
        value: String(user.id),
      }
    })
    .sort((first, second) => first.label.localeCompare(second.label))
  const productOptions = data.filter_options.products
    .map((product) => {
      const title = pickTranslation(product.translations)?.title?.trim()
      return {
        label: title ? `${title} (#${product.id})` : `#${product.id}`,
        value: String(product.id),
      }
    })
    .sort((first, second) => first.label.localeCompare(second.label))
  const languageOptions = data.filter_options.languages
    .map((language) => ({
      label: `${language.native_name || language.name} (${language.code})`,
      value: String(language.id),
    }))
    .sort((first, second) => first.label.localeCompare(second.label))

  return (
    <div
      className={cn(
        'max-sm:has-[div[role="toolbar"]]:mb-16', // Add margin bottom to the table on mobile when the toolbar is visible
        'flex flex-1 flex-col gap-4'
      )}
    >
      <div className='flex items-center justify-between'>
        <div className='flex flex-1 items-center gap-x-2'>
          <DataTableFacetedFilter
            column={table.getColumn('language_id')}
            title={tLabel('language')}
            options={languageOptions}
          />
          <DataTableFacetedFilter
            column={table.getColumn('user_id')}
            title={tLabel('user')}
            options={userOptions}
          />
          <DataTableFacetedFilter
            column={table.getColumn('product_id')}
            title={tLabel('product')}
            options={productOptions}
          />
          <DataTableFacetedFilter
            column={table.getColumn('status')}
            title={tLabel('status')}
            options={[
              { label: tStatus('status.pending'), value: 'pending' },
              { label: tStatus('status.approved'), value: 'approved' },
              { label: tStatus('status.rejected'), value: 'rejected' },
            ]}
          />
          {isFiltered && (
            <Button
              variant='ghost'
              onClick={() => {
                table.resetColumnFilters()
              }}
              className='h-8 px-2 lg:px-3'
            >
              {tDataTable('toolbar.reset')}
              <Cross2Icon className='ms-2 h-4 w-4' />
            </Button>
          )}
        </div>
        <DataTableViewOptions tLabel={tLabel} table={table} />
      </div>
      <div className='overflow-hidden rounded-md border'>
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className='group/row'>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead
                      key={header.id}
                      colSpan={header.colSpan}
                      className={cn(
                        'bg-background group-hover/row:bg-muted group-data-[state=selected]/row:bg-muted',
                        header.column.columnDef.meta?.className,
                        header.column.columnDef.meta?.thClassName
                      )}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && 'selected'}
                  className='group/row'
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        'bg-background group-hover/row:bg-muted group-data-[state=selected]/row:bg-muted',
                        cell.column.columnDef.meta?.className,
                        cell.column.columnDef.meta?.tdClassName
                      )}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className='h-24 text-center'
                >
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} className='mt-auto' />
      <DataTableBulkActions table={table} />
    </div>
  )
}
