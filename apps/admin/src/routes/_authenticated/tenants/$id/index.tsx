import { createFileRoute } from '@tanstack/react-router'
import { TenantShow } from '@/features/tenants/show'

export const Route = createFileRoute('/_authenticated/tenants/$id/')({
  component: TenantShow,
})