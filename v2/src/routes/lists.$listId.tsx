import { createFileRoute, Link, notFound, Outlet } from '@tanstack/react-router'
import { FileQuestion } from 'lucide-react'

import { armoryQuery } from '#/features/armory/armory-query.ts'
import { browserSearch } from '#/features/browser/search-params.ts'
import { buttonClass } from '#/ui/button.tsx'
import { EmptyState } from '#/ui/surfaces.tsx'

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
  component: Outlet,
  notFoundComponent: MissingList,
})

function MissingList() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <EmptyState
        icon={FileQuestion}
        title="This wishlist is not in this browser"
        className="sheen"
        actions={
          <Link to="/lists" className={buttonClass({ look: 'primary' })}>
            Your wishlists
          </Link>
        }
      >
        Wishlists are saved in the browser where you made them. It may be in another one, or it was
        deleted.
      </EmptyState>
    </main>
  )
}
