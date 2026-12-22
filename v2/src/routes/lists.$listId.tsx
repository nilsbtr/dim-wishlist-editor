import { createFileRoute, Link, notFound } from '@tanstack/react-router'

import { armoryQuery } from '#/features/armory/armory-query.ts'
import { editorSearch } from '#/features/browser/search-params.ts'
import { Editor } from '#/features/editor/editor.tsx'
import { openSession } from '#/storage/session.ts'

export const Route = createFileRoute('/lists/$listId')({
  ssr: false,
  validateSearch: editorSearch,
  loader: async ({ params, context }) => {
    const [session, data] = await Promise.all([
      openSession(params.listId),
      context.queryClient.ensureQueryData(armoryQuery),
    ])
    if (!session) throw notFound()
    return { session, ...data }
  },
  staleTime: Infinity,
  component: EditorPage,
  notFoundComponent: MissingList,
})

function EditorPage() {
  const { armory, search, session } = Route.useLoaderData()
  return <Editor armory={armory} search={search} session={session} params={Route.useSearch()} />
}

function MissingList() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-title font-semibold">This wishlist is not in this browser</h1>
      <p className="mt-2 text-quiet">
        Wishlists are saved in the browser where you made them. It may be in another one, or it was
        deleted.
      </p>
      <Link to="/lists" className="mt-4 inline-block underline">
        Your wishlists
      </Link>
    </main>
  )
}
