import { createFileRoute, redirect } from '@tanstack/react-router'
import { hasPermission } from '@/shared/hooks/use-permissions'
import { Carousels } from '@/features/carousel/carousels'

export const Route = createFileRoute('/_authenticated/carousel/carousels/')({
  beforeLoad: () => {
    if (!hasPermission('carousel.admin.carousels.list')) {
      throw redirect({ to: '/403' })
    }
  },
  validateSearch: (search: Record<string, unknown>) => search,
  component: Carousels,
})
