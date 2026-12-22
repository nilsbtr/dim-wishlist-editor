import { Eye, EyeOff } from 'lucide-react'
import { type KeyboardEvent, useState } from 'react'

import { plural, sharedStatus, STATUS_LABELS } from '../../domain/labels.ts'
import { chosenOptions, isChosen } from '../../domain/roll.ts'
import { Button } from '../../ui/button.tsx'
import { litAt } from '../../ui/game-icon.tsx'
import { ColumnHead, PerkFace, perkRowClass } from '../../ui/perk-row.tsx'
import { PerkTrigger } from './perk-details.tsx'
import type { RollEditor } from './use-roll-editor.ts'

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
              <ColumnHead label={column.label} picked={picked.length} status={status} />
              <div
                role="group"
                aria-label={column.label}
                className="grid grid-cols-1 gap-0.5 tray p-1.5 max-sm:grid-cols-2"
              >
                {column.options.map((option) => {
                  const lit = litAt(picked.indexOf(option))
                  const id = `${column.socket}-${option.name}`
                  return (
                    <PerkTrigger
                      key={option.name}
                      socket={column.socket}
                      option={option}
                      data-lit={lit}
                      aria-pressed={lit !== undefined}
                      onClick={() => {
                        setPopped(lit ? undefined : id)
                        pick(column.socket, option)
                      }}
                      onKeyDown={moveFocus}
                      onPointerEnter={() => setHovered({ socket: column.socket, option })}
                      onPointerLeave={() => setHovered(undefined)}
                      onFocus={({ currentTarget }) => {
                        if (currentTarget.matches(':focus-visible'))
                          setHovered({ socket: column.socket, option })
                      }}
                      onBlur={() => setHovered(undefined)}
                      className={perkRowClass(lit !== undefined)}
                    >
                      <PerkFace
                        column={column}
                        option={option}
                        picked={picked}
                        popped={popped === id}
                        status={!status && STATUS_LABELS[option.status]?.[0]}
                        found={option.hashes.some((hash) => wanted.includes(hash))}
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
