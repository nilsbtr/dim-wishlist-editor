import { createFileRoute, getRouteApi, Link } from '@tanstack/react-router'
import { SearchX } from 'lucide-react'

import { WeaponPage } from '#/features/sheet/weapon-page.tsx'
import { buttonClass } from '#/ui/button.tsx'
import { EmptyState } from '#/ui/surfaces.tsx'

const list = getRouteApi('/lists/$listId')

export const Route = createFileRoute('/lists/$listId/weapons/$weapon')({
  params: {
    parse: ({ weapon }) => ({ weapon: Number(weapon) }),
    stringify: ({ weapon }) => ({ weapon: String(weapon) }),
  },
  component: Weapon,
})

function Weapon() {
  const data = list.useLoaderData()
  const weapon = data.armory.weapon(Route.useParams().weapon)
  const { q } = list.useSearch()
  if (!weapon) return <MissingWeapon />
  return <WeaponPage {...data} weapon={weapon} query={q} />
}

function MissingWeapon() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <EmptyState
        icon={SearchX}
        title="This weapon does not exist"
        className="sheen"
        actions={
          <Link
            from="/lists/$listId/weapons/$weapon"
            to="/lists/$listId"
            className={buttonClass({ look: 'primary' })}
          >
            All weapons
          </Link>
        }
      >
        The link may be wrong, or the game no longer has it.
      </EmptyState>
    </main>
  )
}
