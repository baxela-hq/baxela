import { createFileRoute, redirect } from '@tanstack/react-router'
import { hasPermission } from '@/shared/hooks/use-permissions'
import { ExtensionsPage } from '@/features/setting/settings/extensions-page'

export const Route = createFileRoute('/_authenticated/extensions/')({
  beforeLoad: () => {
    if (!hasPermission('*')) {
      throw redirect({ to: '/403' })
    }
  },
  component: ExtensionsPage,
})
