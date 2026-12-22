import { createFileRoute } from '@tanstack/react-router'

import { armoryQuery } from '#/features/armory/armory-query.ts'
import { ListsPage } from '#/features/lists/lists-page.tsx'

export const Route = createFileRoute('/lists/')({
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(armoryQuery),
  staleTime: Infinity,
  head: () => ({ meta: [{ title: 'Wishlists | DIM Wishlist Editor' }] }),
  component: Lists,
})

function Lists() {
  return <ListsPage armory={Route.useLoaderData().armory} />
}
