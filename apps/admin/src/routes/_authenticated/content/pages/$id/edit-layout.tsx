import { createFileRoute } from '@tanstack/react-router'
import { PageLayoutEditor } from '@/features/content/pages/components/layout-editor'

export const Route = createFileRoute('/_authenticated/content/pages/$id/edit-layout')({
  validateSearch: (search: Record<string, unknown>) => search,
  component: PageLayoutEditor,
})
