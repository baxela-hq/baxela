import { createFileRoute } from '@tanstack/react-router'
import { TenantMembers } from '@/features/tenants/members'

export const Route = createFileRoute('/_authenticated/members/')({
  component: TenantMembers,
})