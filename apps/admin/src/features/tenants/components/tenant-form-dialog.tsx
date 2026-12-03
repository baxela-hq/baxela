import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { Locales } from '../data/routes'
import {
  defaultTenantValues,
  tenantFormSchema,
  type Tenant,
  type TenantForm,
} from '../data/schema'
import { useSaveTenant } from '../hooks/use-tenant-mutations'

interface TenantFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tenant: Tenant | null
}

export function TenantFormDialog({
  open,
  onOpenChange,
  tenant,
}: TenantFormDialogProps) {
  const { t, tLabel, tAction, tPlaceHolder, tPageTitle } = useAppTranslation(
    Locales.TENANT,
  )
  const save = useSaveTenant()
  // Mounted fresh per open (the list/detail renders it conditionally), so
  // the initial state comes straight from the row being edited.
  const [form, setForm] = useState<TenantForm>(
    tenant
      ? { name: tenant.name, email: tenant.email, slug: tenant.slug }
      : defaultTenantValues,
  )
  const [invalid, setInvalid] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const parsed = tenantFormSchema.safeParse(form)
    if (!parsed.success) {
      setInvalid(true)
      return
    }

    await save.mutateAsync({ id: tenant?.id, form: parsed.data })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>
            {tenant ? tPageTitle('show') : tAction('create')}
          </DialogTitle>
          <DialogDescription>{tPageTitle('index')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className='space-y-4'>
          <div className='space-y-2'>
            <Label htmlFor='tenant-name'>{tLabel('name')}</Label>
            <Input
              id='tenant-name'
              value={form.name}
              placeholder={tPlaceHolder('name')}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, name: event.target.value }))
              }
              required
              maxLength={255}
            />
          </div>
          <div className='space-y-2'>
            <Label htmlFor='tenant-email'>{tLabel('email')}</Label>
            <Input
              id='tenant-email'
              type='email'
              value={form.email}
              placeholder={tPlaceHolder('email')}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, email: event.target.value }))
              }
              required
              maxLength={255}
            />
          </div>
          <div className='space-y-2'>
            <Label htmlFor='tenant-slug'>{tLabel('slug')}</Label>
            <Input
              id='tenant-slug'
              value={form.slug}
              placeholder={tPlaceHolder('slug')}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, slug: event.target.value }))
              }
              required
              maxLength={63}
              pattern='[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?'
              disabled={Boolean(tenant)}
            />
          </div>
          {invalid ? (
            <p className='text-sm text-destructive'>
              {t('form.errors.invalid')}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              onClick={() => onOpenChange(false)}
            >
              {tAction('cancel')}
            </Button>
            <Button type='submit' disabled={save.isPending}>
              {tAction('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}