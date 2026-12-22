import { Eye, EyeOff } from 'lucide-react'
import { type KeyboardEvent, useState } from 'react'

import type { PerkColumn, PerkOption } from '../../domain/armory.ts'
import { plural, sharedStatus, STATUS_LABELS } from '../../domain/labels.ts'
import { chosenOptions, isChosen } from '../../domain/roll.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { PerkIcon } from '../../ui/game-icon.tsx'
import { PerkTrigger } from './perk-details.tsx'
import type { RollEditor } from './use-roll-editor.ts'

export const iconLook = ({ label }: PerkColumn) => ({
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
  /** Icons only pop in answer to a click, not when another roll opens. */
  const [popped, setPopped] = useState<string>()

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
        className="grid grid-cols-1 items-start gap-x-3 gap-y-5 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]"
        // On wide screens a few columns should not drift apart.
        style={{ maxWidth: `${visible.length * 20}rem` }}
      >
        {visible.map((column) => {
          const picked = chosenOptions(column, perks)
          const status = sharedStatus(column)
          return (
            <div key={column.socket} data-column className="min-w-0">
              <div className="flex h-8 items-center justify-between gap-2 px-1 pb-1.5">
                <p className="shrink-0 text-small font-semibold">{column.label}</p>
                <span
                  className={cx(
                    'truncate rounded-full text-note leading-5.5 font-medium',
                    picked.length > 0 ? 'bg-accent/14 px-2 text-accent-ink' : 'px-1 text-quiet',
                  )}
                >
                  {picked.length || (status ?? 'Any')}
                  {picked.length > 0 && (
                    <span className={cx(column.label.length > 12 && 'sr-only')}> picked</span>
                  )}
                </span>
              </div>
              <div
                role="group"
                aria-label={column.label}
                className="grid grid-cols-1 gap-0.5 rounded-lg border bg-well p-1.5 max-sm:grid-cols-2"
              >
                {column.options.map((option) => {
                  const rank = picked.indexOf(option) + 1
                  const lit = rank > 0
                  const id = `${column.socket}-${option.name}`
                  return (
                    <PerkTrigger
                      key={option.name}
                      option={option}
                      aria-pressed={lit}
                      onClick={() => {
                        setPopped(lit ? undefined : id)
                        pick(column.socket, option)
                      }}
                      onKeyDown={moveFocus}
                      onPointerEnter={() => setHovered({ socket: column.socket, option })}
                      onPointerLeave={() => setHovered(undefined)}
                      className={cx(
                        'group flex min-h-12 w-full min-w-0 items-center gap-2.5 rounded-md px-1.5 py-1 text-left transition-colors focus-visible:outline-offset-0',
                        lit
                          ? 'bg-accent/13 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_50%,transparent)]'
                          : 'hover:bg-ink/7',
                      )}
                    >
                      <span className={cx('relative flex', popped === id && 'animate-pop')}>
                        <PerkIcon
                          plug={option.plug}
                          lit={lit}
                          {...iconLook(column)}
                          unlikely={option.status === 'unlikely'}
                        />
                        {picked.length > 1 && lit && <Rank>{rank}</Rank>}
                      </span>
                      <PerkName
                        option={option}
                        lit={lit}
                        found={option.hashes.some((hash) => wanted.includes(hash))}
                        showStatus={!status}
                      />
                    </PerkTrigger>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      {unlikely.length > 0 && (
        <Button
          size="small"
          className="mt-3 -ml-2"
          aria-expanded={showUnlikely}
          onClick={() => setShowUnlikely(!showUnlikely)}
        >
          {showUnlikely ? <EyeOff size={16} /> : <Eye size={16} />}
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
    className="absolute -top-1 -left-1 grid size-4.5 place-items-center rounded-full bg-ink text-[0.6875rem] leading-none font-bold text-ground"
  >
    {children}
  </span>
)

interface PerkNameProps {
  option: PerkOption
  lit: boolean
  found: boolean
  showStatus: boolean
}

function PerkName({ option, lit, found, showStatus }: PerkNameProps) {
  const status = showStatus && STATUS_LABELS[option.status]?.[0]
  // The dashed outline already says it, which leaves two lines for the name.
  const isQuiet = option.status === 'unlikely'
  return (
    <span className="min-w-0 text-small leading-4.5 font-medium">
      <span
        className={cx(
          status && !isQuiet ? 'block truncate' : 'line-clamp-2 [overflow-wrap:anywhere]',
          !lit && 'text-ink/85 group-hover:text-ink',
          found && 'underline decoration-accent-ink decoration-2 underline-offset-3',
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
