import { createFileRoute } from '@tanstack/react-router'
import { ProductComments } from '@/features/catalog/product-comments'

// Passthrough schema: keeps Laravel-style filter, sort and pagination params
// in the URL unvalidated, like sibling catalog lists.
export const Route = createFileRoute('/_authenticated/catalog/product-comments/')({
  validateSearch: (search: Record<string, unknown>) => search,
  component: ProductComments,
})
