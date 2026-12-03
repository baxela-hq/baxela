import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Header } from '@/components/layout/header'
import { HeaderActions } from '@/components/layout/header-actions'
import { Search } from '@/components/search'
import { Main } from '@/components/layout/main'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { DeleteTenantDialog } from './components/delete-tenant-dialog'
import { TenantFormDialog } from './components/tenant-form-dialog'
import { tenantStatusClasses } from './data/data'
import { Locales } from './data/routes'
import { type Tenant } from './data/schema'
import { useSetTenantStatus } from './hooks/use-tenant-mutations'
import { useTenants } from './hooks/use-tenants'

export function TenantsList() {
  const { tPageTitle, tLabel, tAction, tStatus } = useAppTranslation(
    Locales.TENANT,
  )
  const { data, isLoading } = useTenants()
  const setStatus = useSetTenantStatus()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Tenant | null>(null)
  const [deleting, setDeleting] = useState<Tenant | null>(null)

  const tenants = data ?? []

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (tenant: Tenant) => {
    setEditing(tenant)
    setFormOpen(true)
  }

  return (
    <>
      <Header fixed>
        <Search />
        <HeaderActions />
      </Header>
      <Main>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
          <div>
            <h1 className='text-2xl font-bold tracking-tight'>
              {tPageTitle('index')}
            </h1>
            <p className='text-sm text-muted-foreground'>{tPageTitle('index')}</p>
          </div>
          <Button onClick={openCreate}>{tAction('create')}</Button>
        </div>

        <div className='overflow-hidden rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tLabel('name')}</TableHead>
                <TableHead>{tLabel('slug')}</TableHead>
                <TableHead>{tLabel('email')}</TableHead>
                <TableHead>{tLabel('status')}</TableHead>
                <TableHead>{tLabel('domains')}</TableHead>
                <TableHead className='text-end'>{tLabel('actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <Skeleton className='h-8 w-full' />
                  </TableCell>
                </TableRow>
              ) : tenants.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className='py-8 text-center text-muted-foreground'
                  >
                    {tLabel('no-records')}
                  </TableCell>
                </TableRow>
              ) : (
                tenants.map((tenant) => (
                  <TableRow key={tenant.id}>
                    <TableCell className='font-medium'>
                      <Link
                        to='/tenants/$id'
                        params={{ id: String(tenant.id) }}
                        className='hover:underline'
                      >
                        {tenant.name}
                      </Link>
                    </TableCell>
                    <TableCell>{tenant.slug}</TableCell>
                    <TableCell>{tenant.email}</TableCell>
                    <TableCell>
                      <Badge className={tenantStatusClasses[tenant.status]}>
                        {tStatus(tenant.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>{tenant.domains?.length ?? 0}</TableCell>
                    <TableCell>
                      <div className='flex flex-wrap items-center justify-end gap-2'>
                        <Button asChild variant='ghost' size='sm'>
                          <Link
                            to='/tenants/$id'
                            params={{ id: String(tenant.id) }}
                          >
                            {tAction('view')}
                          </Link>
                        </Button>
                        <Button
                          variant='ghost'
                          size='sm'
                          onClick={() => openEdit(tenant)}
                        >
                          {tAction('edit')}
                        </Button>
                        <Button
                          variant='ghost'
                          size='sm'
                          onClick={() =>
                            setStatus.mutate({
                              id: tenant.id,
                              status:
                                tenant.status === 'active'
                                  ? 'suspended'
                                  : 'active',
                            })
                          }
                        >
                          {tenant.status === 'active'
                            ? tAction('suspend')
                            : tAction('activate')}
                        </Button>
                        <Button
                          variant='ghost'
                          size='sm'
                          className='text-destructive'
                          onClick={() => setDeleting(tenant)}
                        >
                          {tAction('delete')}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Main>

      {formOpen ? (
        <TenantFormDialog
          open
          onOpenChange={setFormOpen}
          tenant={editing}
        />
      ) : null}
      <DeleteTenantDialog
        tenant={deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}