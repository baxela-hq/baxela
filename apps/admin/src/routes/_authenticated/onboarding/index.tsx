import { createFileRoute } from '@tanstack/react-router'
import { Onboarding } from '@/features/tenants/onboarding'

export const Route = createFileRoute('/_authenticated/onboarding/')({
  component: Onboarding,
})