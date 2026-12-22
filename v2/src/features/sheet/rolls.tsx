import { Menu } from '@base-ui/react/menu'
import { ArrowDown, ArrowUp, CopyPlus, Ellipsis, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'

import type { Armory, PerkColumn } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import {
  chosenColumns,
  countLines,
  describeRoll,
  isChosen,
  type Verdict,
} from '../../domain/roll.ts'
import type { Roll } from '../../storage/db.ts'
import { buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { PerkDisc } from '../../ui/game-icon.tsx'
import { menuItemClass, popupClass } from '../../ui/popup.ts'
import { isSquare } from './pool.tsx'
import { layThread } from './thread.ts'
import { GAP, ThreadLine } from './thread-lines.tsx'

export const VERDICT_LABELS: Record<Verdict, string> = { good: 'Good', trash: 'Trash' }
const VERDICT_TEXT: Record<Verdict, string> = { good: 'text-good', trash: 'text-trash' }

export interface RollActions {
  onSelect: () => void
  onDuplicate: () => void
  onMove: (by: -1 | 1) => void
  onDelete: () => void
}

interface RollRowProps extends RollActions {
  armory: Armory
  weapon: number
  columns: PerkColumn[]
  roll: Roll
  number: number
  count: number
  active: boolean
  /** Number of an earlier roll that makes this one pointless, or 0. */
  hiddenBy: number
  wide: boolean
  children?: ReactNode
}

/** One saved roll. Its perks sit in the same columns as the pool below. */
export function RollRow(props: RollRowProps) {
  const { armory, weapon, columns, roll, number, active, hiddenBy, wide, onSelect } = props
  const lines = countLines(roll.perks)
  const missing = missingPerks(armory, columns, roll)

  return (
    <li
      className={cx(
        'group/roll relative',
        wide && 'col-span-full grid grid-cols-subgrid',
        active ? 'rounded-lg bg-ground' : 'rounded-lg hover:bg-ground/50',
      )}
    >
      <button
        type="button"
        aria-pressed={active}
        aria-label={`Roll ${number}, ${VERDICT_LABELS[roll.verdict]} ${roll.usage}: ${describeRoll(armory, weapon, roll.perks)}`}
        onClick={onSelect}
        className={cx(
          'rounded-lg text-left text-small',
          wide
            ? 'col-span-full grid min-h-11 grid-cols-subgrid items-center'
            : 'grid w-full grid-cols-[1fr_auto] gap-y-1.5 py-2.5 pr-12 pl-3',
        )}
      >
        <span className={cx('flex min-w-0 items-baseline gap-1.5', wide && 'pl-3')}>
          <span className={cx('font-semibold', VERDICT_TEXT[roll.verdict])}>
            {VERDICT_LABELS[roll.verdict]}
          </span>
          <span className="truncate">{roll.usage}</span>
        </span>
        {wide ? <WideCells {...props} /> : <NarrowCells {...props} />}
        <span
          className={cx(
            'text-right whitespace-nowrap text-quiet',
            wide ? 'pr-12' : 'col-start-2 row-start-1',
          )}
        >
          {plural(lines, 'line')}
        </span>
      </button>
      <RollMenu {...props} />

      {(props.children || hiddenBy > 0 || missing.length > 0) && (
        <div className="col-span-full flex flex-col gap-2 px-3 pb-3">
          {props.children}
          {hiddenBy > 0 && (
            <p className="text-small text-quiet">
              DIM never shows this roll. Roll {hiddenBy} comes first and covers the same drops.
            </p>
          )}
          {missing.length > 0 && (
            <p className="text-small text-quiet">
              Also asks for {missing.join(', ')}, which this weapon does not have.
            </p>
          )}
        </div>
      )}
    </li>
  )
}

const chosenIn = (column: PerkColumn, roll: Roll) =>
  column.options.filter((option) => isChosen(roll.perks, column.socket, option))

function missingPerks(armory: Armory, columns: PerkColumn[], roll: Roll) {
  return chosenColumns(roll.perks).flatMap(([socket, hashes]) => {
    const known = columns.find((column) => column.socket === socket)?.options ?? []
    return hashes
      .filter((hash) => !known.some((option) => option.hashes.includes(hash)))
      .map((hash) => armory.plug(hash)?.name ?? `an unknown perk (${hash})`)
  })
}

function WideCells({ columns, roll }: RollRowProps) {
  const chosen = columns.map((column) => chosenIn(column, roll))
  const thread = layThread(
    chosen.map((options) => (options.length > 0 ? [0] : [])),
    1,
    1,
  )
  return columns.map((column, index) => {
    const options = chosen[index]!
    const { joint, continues } = thread[index]!
    return (
      <span key={column.socket} className="flex min-w-0 items-center">
        <span className="flex shrink-0" style={{ width: GAP }}>
          {joint && <ThreadLine verdict={roll.verdict} />}
        </span>
        <span className="flex min-w-0 items-center gap-1">
          {options.length === 0 && <span className="px-1 text-quiet">any</span>}
          {options.map((option) => (
            <PerkDisc
              key={option.name}
              plug={option.plug}
              shade={roll.verdict}
              square={isSquare(column)}
              size="small"
            />
          ))}
          {options.length === 1 && (
            <span className="ml-1 line-clamp-2 leading-4 text-balance font-stretch-84%">
              {options[0]!.name}
            </span>
          )}
        </span>
        {continues && (
          <span className="ml-2 flex grow">
            <ThreadLine verdict={roll.verdict} />
          </span>
        )}
      </span>
    )
  })
}

function NarrowCells({ columns, roll }: RollRowProps) {
  const chosen = columns
    .map((column) => ({ column, options: chosenIn(column, roll) }))
    .filter(({ options }) => options.length > 0)
  return (
    <span className="col-span-2 flex flex-wrap items-center gap-y-1">
      {chosen.length === 0 && <span className="text-quiet">any copy</span>}
      {chosen.map(({ column, options }, index) => (
        <span key={column.socket} className="flex items-center gap-1">
          {options.map((option) => (
            <PerkDisc
              key={option.name}
              plug={option.plug}
              shade={roll.verdict}
              square={isSquare(column)}
              size="small"
            />
          ))}
          {/* At the end, so a wrapped row still shows that it goes on. */}
          {index < chosen.length - 1 && (
            <span className="mr-1 flex w-4">
              <ThreadLine verdict={roll.verdict} />
            </span>
          )}
        </span>
      ))}
    </span>
  )
}

function RollMenu({ number, count, onDuplicate, onMove, onDelete }: RollRowProps) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Actions for roll ${number}`}
        className={buttonClass({ look: 'icon' }, 'absolute top-1 right-1')}
      >
        <Ellipsis size={18} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={2} className="z-20">
          <Menu.Popup className={cx(popupClass, 'min-w-44 py-1.5')}>
            <Menu.Item className={menuItemClass} onClick={onDuplicate}>
              <CopyPlus size={16} /> Duplicate
            </Menu.Item>
            <Menu.Item className={menuItemClass} disabled={number === 1} onClick={() => onMove(-1)}>
              <ArrowUp size={16} /> Move up
            </Menu.Item>
            <Menu.Item
              className={menuItemClass}
              disabled={number === count}
              onClick={() => onMove(1)}
            >
              <ArrowDown size={16} /> Move down
            </Menu.Item>
            <Menu.Item className={menuItemClass} onClick={onDelete}>
              <Trash2 size={16} /> Delete
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
