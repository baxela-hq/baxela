import { createFileRoute } from '@tanstack/react-router'
import { TenantsList } from '@/features/tenants'

export const Route = createFileRoute('/_authenticated/tenants/')({
  component: TenantsList,
})