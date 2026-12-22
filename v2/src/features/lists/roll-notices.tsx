import { Link } from '@tanstack/react-router'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import { findProblems } from '../../domain/roll.ts'
import { isForAll, type RollKind } from '../../domain/roll-filter.ts'
import type { Sheets } from '../../storage/session.ts'
import { Notice, noticeActionClass } from '../../ui/notice.tsx'

interface RollNoticesProps {
  armory: Armory
  listId: string
  sheets: Sheets
  /** Called when the player leaves for the list. */
  onOpen: () => void
}

/** What DIM makes of some rolls is probably not what the player wants. */
export function RollNotices({ armory, sheets, ...props }: RollNoticesProps) {
  const ignored = [...sheets].map(
    ([hash, rolls]) => findProblems(armory, hash, rolls).filter(Boolean).length,
  )
  const forAll = [...sheets.values()].map((rolls) => rolls.filter(isForAll).length)
  return (
    <>
      <Remark {...props} counts={ignored} kind="problem">
        {(count) =>
          `${plural(count, 'roll')} will never show up in DIM, because a roll above covers ${count === 1 ? 'it' : 'them'} or a perk does not exist on the weapon.`
        }
      </Remark>
      <Remark {...props} counts={forAll} kind="any">
        {(count) =>
          count === 1
            ? '1 roll has no perks, so DIM marks every copy of its weapon.'
            : `${count} rolls have no perks, so DIM marks every copy of their weapons.`
        }
      </Remark>
    </>
  )
}

interface RemarkProps extends Pick<RollNoticesProps, 'listId' | 'onOpen'> {
  /** How many rolls of each weapon it is about. */
  counts: number[]
  /** The filter that shows them. */
  kind: RollKind
  children: (count: number) => string
}

function Remark({ listId, onOpen, counts, kind, children }: RemarkProps) {
  const affected = counts.filter((count) => count > 0)
  if (affected.length === 0) return null
  return (
    <Notice
      look="warning"
      className="mt-4"
      actions={
        <Link
          to="/lists/$listId"
          params={{ listId }}
          search={{ mine: true, roll: [kind] }}
          onClick={onOpen}
          className={noticeActionClass}
        >
          Show {plural(affected.length, 'weapon')}
        </Link>
      }
    >
      {children(affected.reduce((sum, count) => sum + count, 0))}
    </Notice>
  )
}
