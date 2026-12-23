import { createFileRoute, notFound, redirect } from '@tanstack/react-router'

import { JoinPage, JoinProblem } from '#/features/share/join-page.tsx'
import { SYNC_URL } from '#/storage/sync-server.ts'

/** The link of a shared wishlist. What it leads to is behind "#", so no server ever sees it. */
export const Route = createFileRoute('/join')({
  // Without a sync server this page does not exist, and the server of the app can say so.
  ssr: !SYNC_URL,
  // Another link in the same tab only differs in its hash, and must not show the last wishlist.
  shouldReload: true,
  loader: {
    staleReloadMode: 'blocking',
    handler: async ({ location: { hash } }) => {
      if (!SYNC_URL) throw notFound()
      const { openLink } = await import('#/storage/share.ts')
      const found = await openLink(hash)
      if ('list' in found)
        throw redirect({
          to: '/lists/$listId',
          params: { listId: found.list },
          search: { mine: true },
          replace: true,
        })
      return found
    },
  },
  head: () => ({ meta: [{ title: 'Shared wishlist | DIM Wishlist Editor' }] }),
  component: Join,
  errorComponent: JoinProblem,
})

function Join() {
  return <JoinPage found={Route.useLoaderData()} />
}
