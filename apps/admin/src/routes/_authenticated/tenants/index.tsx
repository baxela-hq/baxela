import { createFileRoute, redirect } from '@tanstack/react-router'
import { hasPermission } from '@/shared/hooks/use-permissions'
import { TenantsList } from '@/features/tenants'

export const Route = createFileRoute('/_authenticated/tenants/')({
  beforeLoad: () => {
    if (!hasPermission('*')) {
      throw redirect({ to: '/403' })
    }
  },
  component: TenantsList,
})
