import { createFileRoute, redirect } from '@tanstack/react-router'
import { hasPermission } from '@/shared/hooks/use-permissions'
import { TenantShow } from '@/features/tenants/show'

export const Route = createFileRoute('/_authenticated/tenants/$id/')({
  beforeLoad: () => {
    if (!hasPermission('*')) {
      throw redirect({ to: '/403' })
    }
  },
  component: TenantShow,
})
