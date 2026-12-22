import type { KeyboardEvent } from 'react'
import { useState } from 'react'

import type { PerkColumn, PerkOption } from '../../domain/armory.ts'
import { sharedStatus, STATUS_LABELS } from '../../domain/labels.ts'
import { isChosen, type Perks, type Verdict } from '../../domain/roll.ts'
import { cx } from '../../ui/classes.ts'
import { PerkDisc } from '../../ui/game-icon.tsx'
import { PerkTrigger } from './perk-details.tsx'
import { drawSpine, laySpine, layThread } from './thread.ts'
import { GAP, JointLines, ThreadLine } from './thread-lines.tsx'

export interface PoolProps {
  /** Columns with the perks that should be visible. */
  columns: PerkColumn[]
  perks: Perks
  verdict: Verdict
  /** Perks to point out because they match the search. */
  wanted: number[]
  /** Draw new pieces of thread, because the player just clicked. */
  animate: boolean
  onPick: (socket: number, option: PerkOption) => void
  onHover: (socket: number, option?: PerkOption) => void
}

export const isSquare = (column: PerkColumn) => column.label.startsWith('Catalyst')

const ROW = 38
/** Stacked: finger-sized rows, the label above them and the gap in the middle. */
const TOUCH_ROW = 46
const LABEL = 40
const SPINE = 44

/** All perks of the weapon in columns, joined by the thread of the active roll. */
export function Pool({ columns, perks, verdict, wanted, animate, onPick, onHover }: PoolProps) {
  const rows = Math.max(...columns.map(({ options }) => options.length))
  const thread = layThread(
    columns.map(({ socket, options }) =>
      options.flatMap((option, row) => (isChosen(perks, socket, option) ? [row] : [])),
    ),
    rows,
    ROW,
  )
  const keys = useGridKeys(columns.map(({ options }) => options.length))

  return columns.map((column, index) => {
    const { joint, pass, continues } = thread[index]!
    return (
      <div
        key={column.socket}
        role="group"
        aria-label={column.label}
        className="relative min-w-0"
        style={{ paddingLeft: GAP, height: rows * ROW, gridColumn: index + 2 }}
      >
        {joint && (
          <JointLines
            joint={joint}
            height={rows * ROW}
            verdict={verdict}
            animate={animate}
            className="absolute top-0 left-0"
          />
        )}
        {pass !== undefined && (
          <div className="absolute right-0 flex" style={{ left: GAP, top: pass - 1 }}>
            <ThreadLine verdict={verdict} animate={animate} />
          </div>
        )}
        {column.options.map((option, row) => {
          const chosen = isChosen(perks, column.socket, option)
          return (
            <PerkTrigger
              key={option.name}
              option={option}
              aria-pressed={chosen}
              onClick={() => onPick(column.socket, option)}
              onPointerEnter={() => onHover(column.socket, option)}
              onPointerLeave={() => onHover(column.socket)}
              className="group flex w-full items-center gap-2 rounded-l-full text-left -outline-offset-1"
              style={{ height: ROW }}
              {...keys(index, row)}
            >
              <PerkDisc
                plug={option.plug}
                shade={chosen ? verdict : 'off'}
                square={isSquare(column)}
                unlikely={option.status === 'unlikely'}
                className="group-hover:ring-2 group-hover:ring-ink/50"
              />
              <PerkName
                option={option}
                chosen={chosen}
                found={isWanted(option, wanted)}
                showStatus={!sharedStatus(column)}
              />
              {chosen && continues && <ThreadLine verdict={verdict} animate={animate} />}
            </PerkTrigger>
          )
        })}
      </div>
    )
  })
}

export const isWanted = ({ hashes }: PerkOption, wanted: number[]) =>
  hashes.some((hash) => wanted.includes(hash))

interface PerkNameProps {
  option: PerkOption
  chosen: boolean
  found: boolean
  showStatus: boolean
}

export function PerkName({ option, chosen, found, showStatus }: PerkNameProps) {
  const status = showStatus && STATUS_LABELS[option.status]?.[0]
  // The dashed outline already says it, which leaves two lines for the name.
  const isQuiet = option.status === 'unlikely'
  return (
    <span
      className={cx(
        'min-w-0 pr-1 text-small leading-4 text-balance',
        // Bold but narrower takes the same space, so picking a perk never moves anything.
        chosen ? 'font-semibold font-stretch-78%' : 'font-stretch-84%',
      )}
    >
      <span
        className={cx(
          found && 'underline decoration-2 underline-offset-3',
          status && !isQuiet && 'block truncate font-stretch-72%',
        )}
      >
        {option.name}
      </span>
      {status && (
        <span
          className={isQuiet ? 'sr-only' : 'block truncate text-note font-normal text-quiet'}
        >{` ${status}`}</span>
      )}
    </span>
  )
}

/** The same pool for narrow screens: columns below each other, the thread in the middle. */
export function StackedPool(props: PoolProps) {
  const { columns, perks, verdict, wanted, animate, onPick, onHover } = props
  const sizes = columns.map(({ options }) => options.length)
  const spines = laySpine(
    columns.map(({ socket, options }) =>
      options.flatMap((option, row) => (isChosen(perks, socket, option) ? [row] : [])),
    ),
    sizes,
    LABEL,
    TOUCH_ROW,
  )
  const keys = useGridKeys(sizes, true)

  return columns.map((column, index) => (
    <div
      key={column.socket}
      role="group"
      aria-label={column.label}
      className="relative grid content-start"
      style={{
        gridTemplateColumns: `minmax(0,1fr) ${SPINE}px minmax(0,1fr)`,
        gridTemplateRows: LABEL,
        gridAutoRows: TOUCH_ROW,
      }}
    >
      <span aria-hidden className="col-span-full self-end pb-1 text-small text-quiet">
        {[column.label, sharedStatus(column)?.toLowerCase()].filter(Boolean).join(', ')}
      </span>
      {spines[index] && (
        <svg
          width={SPINE}
          aria-hidden
          strokeWidth={2}
          className={cx(
            'pointer-events-none absolute inset-y-0 left-1/2 h-full -translate-x-1/2 fill-none',
            verdict === 'good' ? 'stroke-good' : 'stroke-trash',
          )}
        >
          {drawSpine(spines[index], SPINE).map((path) => (
            <path key={path} d={path} pathLength={1} className={cx(animate && 'animate-draw')} />
          ))}
        </svg>
      )}
      {column.options.map((option, position) => {
        const chosen = isChosen(perks, column.socket, option)
        const onLeft = position % 2 === 0
        return (
          <PerkTrigger
            key={option.name}
            option={option}
            aria-pressed={chosen}
            onClick={() => onPick(column.socket, option)}
            onPointerEnter={() => onHover(column.socket, option)}
            onPointerLeave={() => onHover(column.socket)}
            className={cx(
              'group flex min-w-0 items-center gap-2 -outline-offset-1',
              onLeft
                ? 'col-start-1 flex-row-reverse rounded-r-full text-right'
                : 'col-start-3 rounded-l-full text-left',
            )}
            {...keys(index, position)}
          >
            <PerkDisc
              plug={option.plug}
              shade={chosen ? verdict : 'off'}
              square={isSquare(column)}
              unlikely={option.status === 'unlikely'}
              size="large"
              className="group-hover:ring-2 group-hover:ring-ink/50"
            />
            <PerkName
              option={option}
              chosen={chosen}
              found={isWanted(option, wanted)}
              showStatus={!sharedStatus(column)}
            />
          </PerkTrigger>
        )
      })}
    </div>
  ))
}

/**
 * One tab stop for the whole grid. Arrow keys move between perks, space picks (as on any button).
 * Stacked columns have two perks per row.
 */
export function useGridKeys(sizes: number[], stacked = false) {
  const [[column, row], setPosition] = useState<[column: number, row: number]>([0, 0])

  const move = (event: KeyboardEvent<HTMLElement>, toColumn: number, toRow: number) => {
    let target: [number, number] = [toColumn, toRow]
    if (stacked && toRow < 0) target = [toColumn - 1, Infinity]
    else if (stacked && toRow >= sizes[toColumn]!) target = [toColumn + 1, 0]
    const size = sizes[target[0]]
    if (!size) return
    target = [target[0], Math.min(Math.max(target[1], 0), size - 1)]
    event.preventDefault()
    setPosition(target)
    event.currentTarget
      .closest('[data-pool]')
      ?.querySelector<HTMLElement>(`[data-cell="${target.join('-')}"]`)
      ?.focus()
  }

  return (atColumn: number, atRow: number) => ({
    'data-cell': `${atColumn}-${atRow}`,
    tabIndex: atColumn === column && atRow === Math.min(row, sizes[column]! - 1) ? 0 : -1,
    onFocus: () => setPosition([atColumn, atRow]),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const step = stacked ? 2 : 1
      if (event.key === 'ArrowDown') move(event, atColumn, atRow + step)
      else if (event.key === 'ArrowUp') move(event, atColumn, atRow - step)
      else if (event.key === 'ArrowRight')
        move(event, stacked ? atColumn : atColumn + 1, stacked ? atRow + 1 : atRow)
      else if (event.key === 'ArrowLeft')
        move(event, stacked ? atColumn : atColumn - 1, stacked ? atRow - 1 : atRow)
    },
  })
}
