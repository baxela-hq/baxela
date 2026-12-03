import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { domainStatusClasses } from '../data/data'
import { Locales } from '../data/routes'
import { domainFormSchema, type DomainForm } from '../data/schema'
import {
  useAttachDomain,
  useReleaseDomain,
} from '../hooks/use-tenant-mutations'
import { useTenantDomains } from '../hooks/use-tenants'

interface DomainsSectionProps {
  tenantId: number
}

export function DomainsSection({ tenantId }: DomainsSectionProps) {
  const { t, tLabel, tAction, tStatus, tPlaceHolder } = useAppTranslation(
    Locales.TENANT,
  )
  const { data, isLoading } = useTenantDomains(String(tenantId))
  const attach = useAttachDomain()
  const release = useReleaseDomain()

  const [form, setForm] = useState<DomainForm>({
    domain: '',
    is_primary: false,
  })
  const [invalid, setInvalid] = useState(false)

  const domains = data ?? []

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const parsed = domainFormSchema.safeParse(form)
    if (!parsed.success) {
      setInvalid(true)
      return
    }

    await attach.mutateAsync({ id: tenantId, form: parsed.data })
    setForm({ domain: '', is_primary: false })
    setInvalid(false)
  }

  return (
    <div className='space-y-6'>
      <form
        onSubmit={submit}
        className='flex flex-wrap items-end gap-3 rounded-md border p-4'
      >
        <div className='grid min-w-56 flex-1 gap-2'>
          <Label htmlFor='tenant-domain'>{tLabel('domain')}</Label>
          <Input
            id='tenant-domain'
            value={form.domain}
            placeholder={tPlaceHolder('domain')}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, domain: event.target.value }))
            }
            required
            maxLength={253}
          />
        </div>
        <label className='flex items-center gap-2 pb-2 text-sm'>
          <Checkbox
            checked={form.is_primary}
            onCheckedChange={(checked) =>
              setForm((prev) => ({ ...prev, is_primary: checked === true }))
            }
          />
          {tLabel('is-primary')}
        </label>
        <Button type='submit' disabled={attach.isPending}>
          {tAction('attach')}
        </Button>
        {invalid ? (
          <p className='w-full text-sm text-destructive'>
            {t('form.errors.invalid')}
          </p>
        ) : null}
      </form>

      <div className='overflow-hidden rounded-md border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tLabel('domain')}</TableHead>
              <TableHead>{tLabel('status')}</TableHead>
              <TableHead>{tLabel('is-primary')}</TableHead>
              <TableHead>{tLabel('verified-at')}</TableHead>
              <TableHead className='text-end'>{tLabel('actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Skeleton className='h-8 w-full' />
                </TableCell>
              </TableRow>
            ) : domains.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className='py-8 text-center text-muted-foreground'
                >
                  {tLabel('no-records')}
                </TableCell>
              </TableRow>
            ) : (
              domains.map((domain) => (
                <TableRow key={domain.id}>
                  <TableCell className='font-medium'>{domain.domain}</TableCell>
                  <TableCell>
                    <Badge className={domainStatusClasses[domain.status]}>
                      {tStatus(domain.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {domain.is_primary ? tLabel('yes') : tLabel('no')}
                  </TableCell>
                  <TableCell>{domain.verified_at ?? '—'}</TableCell>
                  <TableCell className='text-end'>
                    <Button
                      variant='ghost'
                      size='sm'
                      className='text-destructive'
                      disabled={release.isPending}
                      onClick={() =>
                        release.mutate({ id: tenantId, domainId: domain.id })
                      }
                    >
                      {tAction('release')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}