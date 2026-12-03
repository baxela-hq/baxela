import { createFileRoute } from '@tanstack/react-router'
import { ExtensionsPage } from '@/features/setting/settings/extensions-page'

export const Route = createFileRoute('/_authenticated/extensions/')({
  component: ExtensionsPage,
})