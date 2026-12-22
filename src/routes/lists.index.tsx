import { createFileRoute } from '@tanstack/react-router'

import { armoryQuery } from '#/features/armory/armory-query.ts'
import { ListsPage } from '#/features/lists/lists-page.tsx'

export const Route = createFileRoute('/lists/')({
  ssr: false,
  loader: async ({ context }) => {
    const data = await context.queryClient.ensureQueryData(armoryQuery)
    const { copyFromFirstEditor } = await import('#/storage/first-editor.ts')
    // A problem with old wishlists must not lock anyone out of the new ones.
    await copyFromFirstEditor(data.armory).catch((error: unknown) =>
      console.error('Could not copy the wishlists of the first editor', error),
    )
    return data
  },
  staleTime: Infinity,
  head: () => ({ meta: [{ title: 'Wishlists | DIM Wishlist Editor' }] }),
  component: Lists,
})

function Lists() {
  return <ListsPage armory={Route.useLoaderData().armory} />
}
