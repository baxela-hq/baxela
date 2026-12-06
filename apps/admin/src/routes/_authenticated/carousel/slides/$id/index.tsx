import { createFileRoute, redirect } from '@tanstack/react-router'
import { hasPermission } from '@/shared/hooks/use-permissions'
import { Slides } from '@/features/carousel/slides'

export const Route = createFileRoute('/_authenticated/carousel/slides/$id/')({
  beforeLoad: () => {
    if (!hasPermission('carousel.admin.slides.list')) {
      throw redirect({ to: '/403' })
    }
  },
  validateSearch: (search: Record<string, unknown>) => search,
  component: Slides,
})
