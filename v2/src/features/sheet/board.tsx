import { Eye, EyeOff } from 'lucide-react'
import { type KeyboardEvent, type RefObject, useLayoutEffect, useRef, useState } from 'react'

import { plural, sharedStatus, STATUS_LABELS } from '../../domain/labels.ts'
import { chosenOptions, isChosen, isPart } from '../../domain/roll.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { litAt } from '../../ui/game-icon.tsx'
import {
  ColumnHead,
  columnClass,
  gridOf,
  PerkFace,
  perkRowClass,
  sizeOf,
} from '../../ui/perk-row.tsx'
import { Trace } from '../../ui/trace.tsx'
import { ColumnStrip } from './column-strip.tsx'
import { PerkTrigger } from './perk-details.tsx'
import type { RollEditor } from './use-roll-editor.ts'

interface BoardProps {
  editor: RollEditor
  /** Perks to point out because they match the search. */
  wanted: number[]
}

const NOWHERE: undefined[] = []

/** Every perk the weapon can have, one column per socket. */
export function Board({ editor, wanted }: BoardProps) {
  const { active, columns, compared, hovered, perks, marks, test, pick, setHovered } = editor
  const [showUnlikely, setShowUnlikely] = useState(false)
  /** Icons only pop in answer to a click, not when another roll opens. */
  const [popped, setPopped] = useState<string>()
  /** The perk of each column that the Tab key leads to. The arrow keys go on from there. */
  const [entrances, setEntrances] = useState<Record<number, string>>({})
  const board = useRef<HTMLDivElement>(null)
  const isWrapped = useIsWrapped(board)
  const grid = gridOf(columns)

  const shown = columns.map((column) => {
    const { socket } = column
    const drop = marks.get(socket)
    const others = compared ? chosenOptions(column, compared.perks) : []
    const options = column.options.filter(
      (option) =>
        showUnlikely ||
        option.status !== 'unlikely' ||
        option.name === drop?.perk ||
        others.includes(option) ||
        isChosen(perks, socket, option),
    )
    const picked = chosenOptions(column, perks)
    const entrance = options.find(({ name }) => name === entrances[socket]) ?? picked[0]
    return { ...column, options, picked, others, drop, entrance: entrance ?? options[0] }
  })
  const unlikely = columns.flatMap(({ options }) => options).filter((o) => o.status === 'unlikely')

  // The line follows the first choices, and the copy while one is tested.
  const isTesting = test.run !== undefined
  const stopsAt = (nameIn: (column: (typeof shown)[number]) => string | undefined) =>
    shown.map((column) => {
      const stop = nameIn(column)
      const index = column.options.findIndex(({ name }) => name === stop)
      return index < 0 ? undefined : index
    })
  const stops = stopsAt(({ picked, drop }) => (isTesting ? drop?.perk : picked[0]?.name))
  /** Where the line would go with the perk under the pointer, or for the other roll. */
  const changed = isTesting ? -1 : shown.findIndex(({ socket }) => socket === hovered?.socket)
  const ghost = stopsAt(({ socket, picked, others }) =>
    compared ? others[0]?.name : (socket === hovered?.socket ? hovered.option : picked[0])?.name,
  )
  const hasGhost =
    !isTesting && (compared !== undefined || (changed >= 0 && ghost[changed] !== stops[changed]))
  /** Partial matches do without the first parts of the gun. */
  const optional = columns.filter(isPart).slice(0, editor.options.partial)
  const missing = shown.findIndex(({ drop }) => drop?.mark === 'misses')

  return (
    <>
      {isWrapped && (
        <ColumnStrip
          board={board}
          columns={shown.map(({ socket, label, picked }) => ({
            socket,
            label,
            picked: picked.length,
          }))}
        />
      )}
      <p className="mb-3 hidden text-note text-quiet pointer-coarse:block">
        Tap to pick a perk, hold it to read what it does.
      </p>
      <div
        ref={board}
        data-board
        className={cx(
          'relative grid grid-cols-1 items-start gap-x-3 gap-y-6 lg:max-xl:gap-x-2',
          grid.className,
        )}
        style={grid.style}
      >
        {shown.map((column, place) => {
          const { socket, label, options, picked, others, drop, entrance } = column
          const status = sharedStatus(column)
          return (
            <div
              key={socket}
              data-column={socket}
              data-size={sizeOf(columns[place]!, columns)}
              tabIndex={-1}
              className={cx(columnClass, 'perk-column scroll-mt-28 outline-none lg:scroll-mt-14')}
            >
              <ColumnHead
                label={label}
                picked={picked.length}
                status={status}
                verdict={active?.verdict}
                isOptional={optional.some((part) => part.socket === socket)}
              />
              <div
                role="group"
                aria-label={label}
                className="grid grid-cols-1 gap-0.5 tray p-1.5 max-sm:grid-cols-2 lg:max-xl:p-1"
              >
                {options.map((option, index) => {
                  const lit = litAt(picked.indexOf(option))
                  const other = litAt(others.indexOf(option))
                  const id = `${socket}-${option.name}`
                  const isDropped = option.name === drop?.perk
                  return (
                    <PerkTrigger
                      key={option.name}
                      socket={socket}
                      option={option}
                      data-lit={lit}
                      data-mark={isDropped ? drop.mark : undefined}
                      data-stop={stops[place] === index || undefined}
                      data-compared={isTesting ? undefined : other}
                      aria-pressed={lit !== undefined}
                      tabIndex={option === entrance ? 0 : -1}
                      data-entrance={option === entrance || undefined}
                      onClick={() => {
                        setPopped(lit ? undefined : id)
                        pick(socket, option)
                      }}
                      onKeyDown={moveFocus}
                      onPointerEnter={({ pointerType }) => {
                        if (pointerType === 'mouse') setHovered({ socket, option })
                      }}
                      onPointerLeave={() => setHovered(undefined)}
                      onFocus={({ currentTarget }) => {
                        setEntrances((current) => ({ ...current, [socket]: option.name }))
                        if (currentTarget.matches(':focus-visible')) setHovered({ socket, option })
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
                        drop={isDropped ? drop : undefined}
                        faded={isTesting && !isDropped && !lit}
                      />
                    </PerkTrigger>
                  )
                })}
              </div>
            </div>
          )
        })}
        <Trace
          // Another roll or copy draws its own line instead of moving the last one.
          key={isTesting ? `copy${test.run!.id}` : (active?.id ?? 'new')}
          stops={stops}
          brokenAt={missing < 0 ? undefined : missing}
          isRunning={test.settled}
          className={isTesting ? toneOf(test) : 'text-accent'}
        />
        {/* Stays there, so that the line moves along with the pointer. */}
        <Trace
          key={compared?.id ?? 'hovered'}
          stops={hasGhost ? ghost : NOWHERE}
          around={compared ? undefined : changed}
          isGhost
          className={compared ? 'text-ink' : 'text-accent-ink'}
        />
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
    </>
  )
}

/** The line has the color of the verdict as soon as there is one. */
const toneOf = ({ settled, match }: RollEditor['test']) =>
  settled && match ? (match.roll.verdict === 'good' ? 'text-good' : 'text-trash') : 'text-ink'

/** Whether the columns take more than one row. */
function useIsWrapped(board: RefObject<HTMLElement | null>) {
  const [isWrapped, setIsWrapped] = useState(false)
  useLayoutEffect(() => {
    const grid = board.current
    if (!grid) return undefined
    const observer = new ResizeObserver(() => {
      const tops = [...grid.querySelectorAll('[data-column]')].map(
        (column) => column.getBoundingClientRect().top,
      )
      setIsWrapped(tops.length > 1 && Math.abs(tops.at(-1)! - tops[0]!) > 2)
    })
    observer.observe(grid)
    return () => observer.disconnect()
  }, [board])
  return isWrapped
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
