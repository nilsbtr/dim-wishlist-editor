import { Link } from '@tanstack/react-router'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import { findHidden, hasUnmatched } from '../../domain/roll.ts'
import type { Sheets } from '../../storage/session.ts'
import { Notice } from '../../ui/notice.tsx'
import { textLinkClass } from '../../ui/popup.ts'

/** More would only be a wall of names. */
const LIMIT = 12

interface IgnoredRollsProps {
  armory: Armory
  listId: string
  sheets: Sheets
  /** Called when the player leaves for one of the weapons. */
  onOpen: () => void
}

/** Rolls that DIM never shows, because another one comes first or their perks do not exist. */
export function IgnoredRolls({ armory, listId, sheets, onOpen }: IgnoredRollsProps) {
  const weapons = [...sheets].flatMap(([hash, rolls]) => {
    const hidden = findHidden(rolls)
    const count = rolls.filter(
      (roll, index) => hidden[index]! >= 0 || hasUnmatched(armory, { ...roll, weapon: hash }),
    ).length
    return count > 0 ? { hash, count } : []
  })
  if (weapons.length === 0) return null
  const total = weapons.reduce((sum, { count }) => sum + count, 0)
  return (
    <Notice look="warning" className="mt-4">
      {`${plural(total, 'roll')} will never show up in DIM, because a roll above covers ${total === 1 ? 'it' : 'them'} or a perk does not exist on the weapon.`}
      <details className="mt-1">
        <summary className="w-fit cursor-pointer font-semibold">
          Show {plural(weapons.length, 'weapon')}
        </summary>
        <span className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-1">
          {weapons.slice(0, LIMIT).map(({ hash }) => (
            <Link
              key={hash}
              to="/lists/$listId/weapons/$weapon"
              params={{ listId, weapon: hash }}
              onClick={onOpen}
              className={textLinkClass}
            >
              {armory.weapon(hash)?.name}
            </Link>
          ))}
          {weapons.length > LIMIT && <span>and {weapons.length - LIMIT} more</span>}
        </span>
      </details>
    </Notice>
  )
}
