import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'

import { plural } from '#/domain/labels.ts'
import { db } from '#/storage/db.ts'
import { createList } from '#/storage/session.ts'
import { Button } from '#/ui/button.tsx'
import { ThemeSwitch } from '#/ui/theme-switch.tsx'

export const Route = createFileRoute('/lists/')({
  ssr: false,
  loader: async () => (await db.lists.orderBy('updatedAt').toArray()).toReversed(),
  component: Lists,
})

const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

function Lists() {
  const lists = Route.useLoaderData()
  const navigate = useNavigate()
  const create = async () => {
    const { id } = await createList('My wishlist')
    await navigate({ to: '/lists/$listId', params: { listId: id } })
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-14 max-sm:px-4 max-sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-name font-extrabold tracking-tight font-stretch-expanded">
          Your wishlists
        </h1>
        <div className="flex items-center gap-2">
          <ThemeSwitch />
          <Button look="primary" onClick={() => void create()}>
            New wishlist
          </Button>
        </div>
      </div>
      {lists.length === 0 ? (
        <p className="mt-6 text-quiet">
          None yet. A wishlist holds the rolls you want DIM to mark for you.
        </p>
      ) : (
        <ul className="mt-10 flex flex-col gap-2.5">
          {lists.map(({ id, name, weapons, rolls, updatedAt }) => (
            <li key={id}>
              <Link
                to="/lists/$listId"
                params={{ listId: id }}
                className="flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded-lg bg-raised bg-linear-100 from-light/22 to-transparent to-60% px-5 py-5 transition-shadow hover:shadow-[0_0_0_1.5px_var(--light)]"
              >
                <span className="min-w-0 grow truncate text-title font-bold font-stretch-112%">
                  {name}
                </span>
                <span className="text-small text-quiet">
                  {plural(rolls, 'roll')} on {plural(weapons, 'weapon')}
                </span>
                <span className="text-small text-quiet">{day.format(updatedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
