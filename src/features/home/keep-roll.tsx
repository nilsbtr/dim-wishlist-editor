import { Menu } from '@base-ui/react/menu'
import { useNavigate } from '@tanstack/react-router'
import { ListPlus, Plus } from 'lucide-react'

import { isSameRoll, type Perks } from '../../domain/roll.ts'
import { mayEdit } from '../../domain/sharing/roles.ts'
import type { Wishlist } from '../../storage/db.ts'
import { useOverview } from '../../storage/overview.ts'
import { Action, menuPopupClass } from '../../ui/action-menu.tsx'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { EXAMPLE } from './example-data.ts'

/** The first wishlist needs a name, and nobody wants to think of one yet. */
const FIRST_NAME = 'My wishlist'

/** Puts the roll of the example into a wishlist and goes on there. */
export function KeepRoll({ perks }: { perks: Perks }) {
  // Others can only be looked at.
  const lists = useOverview()?.filter(({ shared }) => mayEdit(shared))
  const navigate = useNavigate()
  const { hash, name } = EXAMPLE

  const keepIn = async (list?: Wishlist) => {
    // The home page works without them until somebody wants to keep something.
    const [{ createList, createRoll, openSession }, { notify }] = await Promise.all([
      import('../../storage/session.ts'),
      import('../../ui/toaster.tsx'),
    ])
    const roll = createRoll({ perks })
    let kept = roll.id
    let message = `${name} is in “${list?.name ?? FIRST_NAME}”`
    let id = list?.id
    if (id) {
      const session = await openSession(id)
      const rolls = session?.rolls(hash) ?? []
      const same = rolls.find((other) => isSameRoll(other, roll))
      if (same) {
        kept = same.id
        message = `“${list?.name}” already has this roll`
      } else {
        session?.setRolls(hash, [[hash, (now) => [...now, roll]]])
        if (rolls.length > 0) message = `Now roll ${rolls.length + 1} in “${list?.name}”`
      }
    } else ({ id } = await createList(FIRST_NAME, { recent: [hash] }, new Map([[hash, [roll]]])))
    await navigate({
      to: '/lists/$listId/weapons/$weapon',
      params: { listId: id, weapon: hash },
      search: { mine: true },
      state: { roll: kept },
    })
    notify(message)
  }
  const keep = (list?: Wishlist) =>
    void keepIn(list).catch((error: unknown) => console.error('Could not keep the roll', error))

  const isEmpty = Object.keys(perks).length === 0
  const button = <Button look="outline" size="small" disabled={isEmpty || !lists} />
  const label = (
    <>
      <ListPlus size={16} aria-hidden /> Keep this roll
    </>
  )
  if (!lists?.length)
    return (
      <Button look="outline" size="small" disabled={isEmpty || !lists} onClick={() => keep()}>
        {label}
      </Button>
    )
  return (
    <Menu.Root>
      <Menu.Trigger render={button}>{label}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} className="z-60">
          <Menu.Popup
            className={cx(
              menuPopupClass,
              'max-h-[min(24rem,var(--available-height))] overflow-y-auto',
            )}
          >
            <Menu.Group>
              <Menu.GroupLabel className="px-3.5 pt-1.5 pb-1 text-note font-medium text-quiet">
                Add it to
              </Menu.GroupLabel>
              {lists.map((list) => (
                <Action key={list.id} onClick={() => keep(list)}>
                  <span className="truncate">{list.name}</span>
                </Action>
              ))}
            </Menu.Group>
            <Menu.Separator className="my-1 h-px bg-line" />
            <Action icon={Plus} onClick={() => keep()}>
              A new wishlist
            </Action>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
