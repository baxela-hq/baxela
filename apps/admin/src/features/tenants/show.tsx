import { useState } from 'react'
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { DeleteTenantDialog } from './components/delete-tenant-dialog'
import { DomainsSection } from './components/domains-section'
import { TenantFormDialog } from './components/tenant-form-dialog'
import { tenantStatusClasses } from './data/data'
import { Locales } from './data/routes'
import { useOneTenant } from './hooks/use-tenants'

const route = getRouteApi('/_authenticated/tenants/$id/')

export function TenantShow() {
  const { id } = route.useParams()
  const navigate = useNavigate()
  const { tPageTitle, tLabel, tAction, tStatus } = useAppTranslation(
    Locales.TENANT,
  )
  const { data: tenant, isLoading } = useOneTenant(id)

  const [formOpen, setFormOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  return (
    <>
      <Header />
      <Main>
        <div className='mb-4'>
          <Button asChild variant='ghost' size='sm'>
            <Link to='/tenants'>{tAction('back')}</Link>
          </Button>
        </div>

        {isLoading || !tenant ? (
          <Skeleton className='h-56 w-full' />
        ) : (
          <>
            <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
              <div>
                <h1 className='text-2xl font-bold tracking-tight'>
                  {tenant.name}
                </h1>
                <p className='text-sm text-muted-foreground'>
                  {tPageTitle('show')} · {tenant.slug}
                </p>
              </div>
              <div className='flex items-center gap-2'>
                <Button variant='outline' onClick={() => setFormOpen(true)}>
                  {tAction('edit')}
                </Button>
                <Button
                  variant='destructive'
                  onClick={() => setDeleteOpen(true)}
                >
                  {tAction('delete')}
                </Button>
              </div>
            </div>

            <Tabs defaultValue='overview'>
              <TabsList>
                <TabsTrigger value='overview'>
                  {tLabel('overview')}
                </TabsTrigger>
                <TabsTrigger value='domains'>
                  {tLabel('domains')}
                </TabsTrigger>
              </TabsList>
              <TabsContent value='overview' className='mt-4'>
                <div className='grid gap-4 rounded-md border p-6 sm:grid-cols-2'>
                  <div>
                    <p className='text-sm text-muted-foreground'>
                      {tLabel('slug')}
                    </p>
                    <p>{tenant.slug}</p>
                  </div>
                  <div>
                    <p className='text-sm text-muted-foreground'>
                      {tLabel('email')}
                    </p>
                    <p>{tenant.email}</p>
                  </div>
                  <div>
                    <p className='text-sm text-muted-foreground'>
                      {tLabel('status')}
                    </p>
                    <Badge className={tenantStatusClasses[tenant.status]}>
                      {tStatus(tenant.status)}
                    </Badge>
                  </div>
                </div>
              </TabsContent>
              <TabsContent value='domains' className='mt-4'>
                <DomainsSection tenantId={tenant.id} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </Main>

      {formOpen ? (
        <TenantFormDialog
          open
          onOpenChange={setFormOpen}
          tenant={tenant ?? null}
        />
      ) : null}
      <DeleteTenantDialog
        tenant={deleteOpen ? tenant ?? null : null}
        onOpenChange={(open) => {
          if (!open) setDeleteOpen(false)
        }}
        onDeleted={() => void navigate({ to: '/tenants' })}
      />
    </>
  )
}