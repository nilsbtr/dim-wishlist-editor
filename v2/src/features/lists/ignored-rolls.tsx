import { Link } from '@tanstack/react-router'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import { findProblems } from '../../domain/roll.ts'
import type { Sheets } from '../../storage/session.ts'
import { Notice, noticeActionClass } from '../../ui/notice.tsx'

interface IgnoredRollsProps {
  armory: Armory
  listId: string
  sheets: Sheets
  /** Called when the player leaves for the list. */
  onOpen: () => void
}

/** Rolls that DIM never shows, because another one comes first or their perks do not exist. */
export function IgnoredRolls({ armory, listId, sheets, onOpen }: IgnoredRollsProps) {
  const counts = [...sheets]
    .map(([hash, rolls]) => findProblems(armory, hash, rolls).filter(Boolean).length)
    .filter((count) => count > 0)
  if (counts.length === 0) return null
  const total = counts.reduce((sum, count) => sum + count, 0)
  return (
    <Notice
      look="warning"
      className="mt-4"
      actions={
        <Link
          to="/lists/$listId"
          params={{ listId }}
          search={{ mine: true, roll: ['problem'] }}
          onClick={onOpen}
          className={noticeActionClass}
        >
          Show {plural(counts.length, 'weapon')}
        </Link>
      }
    >
      {`${plural(total, 'roll')} will never show up in DIM, because a roll above covers ${total === 1 ? 'it' : 'them'} or a perk does not exist on the weapon.`}
    </Notice>
  )
}
