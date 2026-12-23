import { createFileRoute, Link, notFound, Outlet, useParams } from '@tanstack/react-router'
import { FileQuestion } from 'lucide-react'

import { armoryQuery } from '#/features/armory/armory-query.ts'
import { browserSearch } from '#/features/browser/search-params.ts'
import { useEndOfSharing, useIntroduction, useSync } from '#/features/share/use-sync.ts'
import { SYNC_URL } from '#/storage/sync-server.ts'
import { buttonClass } from '#/ui/button.tsx'
import { MissingPage } from '#/ui/surfaces.tsx'
import { Toaster } from '#/ui/toaster.tsx'

/** Everything below shares the open wishlist and its undo history. */
export const Route = createFileRoute('/lists/$listId')({
  ssr: false,
  validateSearch: browserSearch,
  loader: async ({ params, context }) => {
    const [session, data] = await Promise.all([
      // Loaded on demand, because the home page needs no database.
      import('#/storage/session.ts').then(({ openSession }) => openSession(params.listId)),
      context.queryClient.ensureQueryData(armoryQuery),
    ])
    if (!session) throw notFound()
    return { session, ...data }
  },
  staleTime: Infinity,
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.session.getState().list.name ?? 'Wishlist'} | DIM Wishlist Editor` },
    ],
  }),
  component: OpenList,
  notFoundComponent: MissingList,
})

function OpenList() {
  const { session } = Route.useLoaderData()
  useSync(session)
  useEndOfSharing(session)
  useIntroduction(session, useParams({ strict: false }).weapon)
  return (
    <Toaster>
      <Outlet />
    </Toaster>
  )
}

function MissingList() {
  return (
    <MissingPage
      icon={FileQuestion}
      title="This wishlist is not in this browser"
      actions={
        <Link to="/lists" className={buttonClass({ look: 'primary' })}>
          Your wishlists
        </Link>
      }
    >
      Wishlists are saved in the browser where you made them. It may be in another one, or it was
      deleted.{SYNC_URL && ' Somebody else can share it: “Share” in its menu gives them a link.'}
    </MissingPage>
  )
}
