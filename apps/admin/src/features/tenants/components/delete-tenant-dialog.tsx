import { ConfirmDialog } from '@/components/confirm-dialog'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { Locales } from '../data/routes'
import { type Tenant } from '../data/schema'
import { useDeleteTenant } from '../hooks/use-tenant-mutations'

interface DeleteTenantDialogProps {
  tenant: Tenant | null
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

export function DeleteTenantDialog({
  tenant,
  onOpenChange,
  onDeleted,
}: DeleteTenantDialogProps) {
  const { tAction, tPageTitle } = useAppTranslation(Locales.TENANT)
  const remove = useDeleteTenant()

  return (
    <ConfirmDialog
      open={tenant !== null}
      onOpenChange={onOpenChange}
      title={`${tAction('delete')} ${tPageTitle('show')}`}
      desc={tenant?.name ?? ''}
      confirmText={tAction('delete')}
      cancelBtnText={tAction('cancel')}
      destructive
      isLoading={remove.isPending}
      handleConfirm={async () => {
        if (tenant === null) return
        await remove.mutateAsync(tenant.id)
        onOpenChange(false)
        onDeleted?.()
      }}
      className='sm:max-w-sm'
    />
  )
}