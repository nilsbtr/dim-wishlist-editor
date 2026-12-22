import { type KeyboardEvent, useState } from 'react'

import type { PerkColumn, PerkOption } from '../../domain/armory.ts'
import { plural, sharedStatus, STATUS_LABELS } from '../../domain/labels.ts'
import { chosenOptions, isChosen } from '../../domain/roll.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { PerkLamp } from '../../ui/game-icon.tsx'
import { PerkTrigger } from './perk-details.tsx'
import type { RollEditor } from './use-roll-editor.ts'

export const lampLook = ({ label }: PerkColumn) => ({
  shape: label.startsWith('Catalyst') ? ('square' as const) : ('round' as const),
  picture: label === 'Intrinsic',
})

interface BoardProps {
  editor: RollEditor
  /** Perks to point out because they match the search. */
  wanted: number[]
}

/** Every perk the weapon can have, one column per socket. */
export function Board({ editor, wanted }: BoardProps) {
  const { columns, perks, pick, setHovered } = editor
  const [showUnlikely, setShowUnlikely] = useState(false)
  /** Lamps only flare up in answer to a click, not when another roll opens. */
  const [flare, setFlare] = useState<string>()

  const visible = columns.map((column) => ({
    ...column,
    options: column.options.filter(
      (option) =>
        showUnlikely || option.status !== 'unlikely' || isChosen(perks, column.socket, option),
    ),
  }))
  const unlikely = columns.flatMap(({ options }) => options).filter((o) => o.status === 'unlikely')

  return (
    <div data-board>
      <div
        className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-[repeat(auto-fit,minmax(9.25rem,1fr))]"
        // On wide screens a few columns should not drift apart.
        style={{ maxWidth: `${visible.length * 17}rem` }}
      >
        {visible.map((column) => {
          const picked = chosenOptions(column, perks)
          const status = sharedStatus(column)
          return (
            <div
              key={column.socket}
              role="group"
              aria-label={column.label}
              data-column
              className="@container min-w-0 max-sm:col-span-full max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3"
            >
              <p className="pb-2.5 text-small font-semibold max-sm:col-span-full">
                {column.label}
                {status && <span className="font-normal text-quiet"> {status.toLowerCase()}</span>}
              </p>
              {column.options.map((option) => {
                const rank = picked.indexOf(option) + 1
                const lit = rank > 0
                const id = `${column.socket}-${option.name}`
                const found = option.hashes.some((hash) => wanted.includes(hash))
                return (
                  <PerkTrigger
                    key={option.name}
                    option={option}
                    aria-pressed={lit}
                    onClick={() => {
                      setFlare(lit ? undefined : id)
                      pick(column.socket, option)
                    }}
                    onKeyDown={moveFocus}
                    onPointerEnter={() => setHovered({ socket: column.socket, option })}
                    onPointerLeave={() => setHovered(undefined)}
                    className="group flex h-15 w-full items-center gap-2.5 @min-[13rem]:sm:h-17 @min-[13rem]:sm:gap-3 rounded-l-full text-left"
                  >
                    <span className={cx('relative flex', flare === id && 'animate-ignite')}>
                      <PerkLamp
                        plug={option.plug}
                        lit={lit}
                        {...lampLook(column)}
                        unlikely={option.status === 'unlikely'}
                        className="group-hover:brightness-125 @min-[13rem]:sm:size-14"
                      />
                      {picked.length > 1 && lit && <Rank>{rank}</Rank>}
                    </span>
                    <PerkName
                      option={option}
                      lit={lit}
                      dim={picked.length > 0}
                      found={found}
                      showStatus={!status}
                    />
                  </PerkTrigger>
                )
              })}
            </div>
          )
        })}
      </div>
      {unlikely.length > 0 && (
        <Button
          size="small"
          className="mt-4 -ml-3"
          aria-expanded={showUnlikely}
          onClick={() => setShowUnlikely(!showUnlikely)}
        >
          {showUnlikely ? 'Hide' : 'Show'} {plural(unlikely.length, 'unlikely perk')}
        </Button>
      )}
    </div>
  )
}

/** Position in the order of preference. */
export const Rank = ({ children }: { children: number }) => (
  <span
    aria-hidden
    className="absolute -top-1 -left-1 grid size-5 place-items-center rounded-full bg-ink text-note leading-none font-bold text-ground"
  >
    {children}
  </span>
)

interface PerkNameProps {
  option: PerkOption
  lit: boolean
  /** Another perk of this column is picked, so this one steps back. */
  dim: boolean
  found: boolean
  showStatus: boolean
}

function PerkName({ option, lit, dim, found, showStatus }: PerkNameProps) {
  const status = showStatus && STATUS_LABELS[option.status]?.[0]
  // The dashed outline already says it, which leaves two lines for the name.
  const isQuiet = option.status === 'unlikely'
  return (
    <span
      className={cx(
        'min-w-0 text-small leading-4.5 text-balance @min-[13rem]:sm:text-base @min-[13rem]:sm:leading-5',
        // Bold but narrower takes the same space, so picking a perk never moves anything.
        lit ? 'font-bold font-stretch-82%' : 'font-stretch-90%',
        dim && !lit && 'text-quiet group-hover:text-ink',
      )}
    >
      <span
        className={cx(
          found && 'underline decoration-light decoration-2 underline-offset-3',
          status && !isQuiet && 'block truncate font-stretch-75%',
        )}
      >
        {option.name}
      </span>
      {status && (
        <span className={isQuiet ? 'sr-only' : 'block truncate text-note font-normal text-quiet'}>
          {` ${status}`}
        </span>
      )}
    </span>
  )
}

const ARROWS: Record<string, [x: number, y: number]> = {
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
}

/** Arrow keys move to the perk that is next in that direction, whatever the layout looks like. */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const direction = ARROWS[event.key]
  const board = event.currentTarget.closest('[data-board]')
  if (!direction || !board) return
  event.preventDefault()
  const positionOf = (element: Element) => {
    const { left, top, height } = element.getBoundingClientRect()
    return [left, top + height / 2] as const
  }
  const [x, y] = positionOf(event.currentTarget)
  const [dx, dy] = direction
  let best: { element: HTMLElement; cost: number } | undefined
  for (const element of board.querySelectorAll<HTMLElement>('[data-column] button')) {
    const [toX, toY] = positionOf(element)
    const ahead = (toX - x) * dx + (toY - y) * dy
    const aside = Math.abs((toX - x) * dy) + Math.abs((toY - y) * dx)
    // Staying in the same row or column counts more than being close.
    const cost = ahead + aside * 3
    if (ahead > 1 && (!best || cost < best.cost)) best = { element, cost }
  }
  best?.element.focus()
}
