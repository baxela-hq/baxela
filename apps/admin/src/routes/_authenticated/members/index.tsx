import { createFileRoute, redirect } from '@tanstack/react-router'
import { hasPermission } from '@/shared/hooks/use-permissions'
import { TenantMembers } from '@/features/tenants/members'

export const Route = createFileRoute('/_authenticated/members/')({
  beforeLoad: () => {
    if (!hasPermission('tenant.admin.memberships.list')) {
      throw redirect({ to: '/403' })
    }
  },
  component: TenantMembers,
})
