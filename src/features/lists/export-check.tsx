import { Link } from '@tanstack/react-router'
import { Check, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import { findProblems } from '../../domain/roll.ts'
import { isForAll, type RollKind } from '../../domain/roll-filter.ts'
import type { Sheets } from '../../storage/session.ts'
import { textLinkClass } from '../../ui/popup.ts'

interface ExportCheckProps {
  armory: Armory
  listId: string
  sheets: Sheets
  /** How many lines the file for DIM has. A backup has none, and keeps every roll as it is. */
  lines: number | undefined
  /** Called when the player leaves for the list. */
  onOpen: () => void
}

/** What is in the export, and which rolls DIM probably treats in another way than intended. */
export function ExportCheck({ armory, listId, sheets, lines, onOpen }: ExportCheckProps) {
  const ignored = [...sheets].map(
    ([hash, rolls]) => findProblems(armory, hash, rolls).filter(Boolean).length,
  )
  const forAll = [...sheets.values()].map((rolls) => rolls.filter(isForAll).length)
  const all = sum([...sheets.values()].map((rolls) => rolls.length))
  const forDim = lines !== undefined

  const warning = (counts: number[], kind: RollKind, say: (count: number) => string) => {
    const affected = counts.filter((count) => count > 0)
    return (
      forDim &&
      affected.length > 0 && (
        <Line icon={<TriangleAlert size={16} aria-hidden className="text-warn" />}>
          <span className="min-w-0 grow">{say(sum(affected))}</span>
          <Link
            to="/lists/$listId"
            params={{ listId }}
            search={{ mine: true, roll: [kind] }}
            onClick={onOpen}
            className={textLinkClass}
          >
            Show {plural(affected.length, 'weapon')}
          </Link>
        </Line>
      )
    )
  }
  return (
    <ul className="mt-4 divide-y divide-line/70 rounded-lg border border-line/80 text-small">
      <Line icon={<Check size={16} strokeWidth={2.5} aria-hidden className="text-good" />}>
        <span className="min-w-0 grow">
          <b className="font-semibold">{plural(forDim ? all - sum(ignored) : all, 'roll')}</b> on{' '}
          {plural(sheets.size, 'weapon')}
        </span>
        {forDim && <span className="text-note text-quiet">{plural(lines, 'line')}</span>}
      </Line>
      {warning(
        ignored,
        'problem',
        (count) => `${plural(count, 'roll')} never ${count === 1 ? 'shows' : 'show'} up in DIM`,
      )}
      {warning(forAll, 'any', (count) =>
        count === 1
          ? '1 roll has no perks and marks every copy'
          : `${count} rolls have no perks and mark every copy`,
      )}
    </ul>
  )
}

const sum = (counts: number[]) => counts.reduce((total, count) => total + count, 0)

const Line = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <li className="flex min-h-10 items-center gap-3 px-4 py-1.5 *:shrink-0">
    {icon}
    {children}
  </li>
)
