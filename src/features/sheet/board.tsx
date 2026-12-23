import {
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import { sharedStatus, STATUS_LABELS } from '../../domain/labels.ts'
import { chosenOptions, isChosen, isPart } from '../../domain/roll.ts'
import { cx } from '../../ui/classes.ts'
import { litAt } from '../../ui/game-icon.tsx'
import { ColumnHead, columnClass, gridOf, PerkFace, perkRowClass } from '../../ui/perk-row.tsx'
import { isSmallScreen } from '../../ui/screen.ts'
import { Trace } from '../../ui/trace.tsx'
import { ColumnStrip } from './column-strip.tsx'
import { openPerkSheet, PerkTrigger } from './perk-details.tsx'
import type { RollEditor } from './use-roll-editor.ts'

interface BoardProps {
  editor: RollEditor
  /** Perks to point out because they match the search. */
  wanted: number[]
}

const NOWHERE: undefined[] = []

const isTouch = (event: MouseEvent) =>
  event instanceof PointerEvent && event.pointerType === 'touch'

/** Every perk the weapon can have, one column per socket. */
export function Board({ editor, wanted }: BoardProps) {
  const {
    active,
    columns,
    compared,
    trial,
    hovered,
    perks,
    marks,
    test,
    pick,
    setHovered,
    showsUnlikely,
    canEdit,
  } = editor
  /** Icons only pop in answer to a click, not when another roll opens. */
  const [popped, setPopped] = useState<string>()
  /** The perk of each column that the Tab key leads to. The arrow keys go on from there. */
  const [entrances, setEntrances] = useState<Record<number, string>>({})
  const board = useRef<HTMLDivElement>(null)
  const grid = gridOf(columns)

  const shown = columns.map((column) => {
    const { socket } = column
    const drop = marks.get(socket)
    const others = compared ? chosenOptions(column, compared.perks) : []
    const options = column.options.filter(
      (option) =>
        showsUnlikely ||
        option.status !== 'unlikely' ||
        option.name === drop?.perk ||
        others.includes(option) ||
        isChosen(perks, socket, option),
    )
    const picked = chosenOptions(column, perks)
    const entrance = options.find(({ name }) => name === entrances[socket]) ?? picked[0]
    return { ...column, options, picked, others, drop, entrance: entrance ?? options[0] }
  })

  const hasStrip = useFit(board, shown.map(({ options }) => options.length).join(' '))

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
    compared
      ? others[0]?.name
      : (socket === hovered?.socket && trial?.rank === 1 ? trial.option : picked[0])?.name,
  )
  const hasGhost =
    !isTesting && (compared !== undefined || (changed >= 0 && ghost[changed] !== stops[changed]))
  const view = `${active?.id} ${test.settled} ${hasStrip}`
  const seen = useRef<string>(undefined)
  useEffect(() => {
    if (seen.current === view || !board.current) return
    seen.current = view
    showStops(board.current)
  }, [view])

  /** Partial matches do without the first parts of the gun. */
  const optional = columns.filter(isPart).slice(0, editor.options.partial)
  const missing = shown.findIndex(({ drop }) => drop?.mark === 'misses')

  return (
    <>
      {hasStrip && (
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
        {canEdit
          ? 'Tap to pick a perk, hold it to read what it does.'
          : 'Tap a perk to read what it does.'}
      </p>
      <div
        ref={board}
        data-board
        className={cx(
          'relative grid grid-cols-1 items-start gap-x-3 gap-y-6 lg:gap-y-4 lg:max-xl:gap-x-2',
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
              tabIndex={-1}
              className={cx(columnClass, 'scroll-mt-28 outline-none lg:scroll-mt-14')}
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
                className="grid grid-cols-1 gap-0.5 tray p-1.5 max-sm:grid-cols-2 tight:gap-0 tight:p-1"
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
                      aria-disabled={!canEdit || undefined}
                      tabIndex={option === entrance ? 0 : -1}
                      data-entrance={option === entrance || undefined}
                      onClick={({ shiftKey, nativeEvent }) => {
                        if (!canEdit) {
                          if (isTouch(nativeEvent)) openPerkSheet({ socket, option })
                          return
                        }
                        setPopped(lit ? undefined : id)
                        pick(socket, option, shiftKey)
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
                        next={trial?.option === option ? trial.rank : undefined}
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
          className={isTesting ? toneOf(test) : 'text-accent-line'}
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
    </>
  )
}

/** The line has the color of the verdict as soon as there is one. */
const toneOf = ({ settled, match }: RollEditor['test']) =>
  settled && match ? (match.roll.verdict === 'good' ? 'text-good' : 'text-trash') : 'text-ink'

/**
 * Keeps the height of the perks up to date. Returns whether the columns take so many rows that
 * players need a way through them.
 */
function useFit(board: RefObject<HTMLElement | null>, counts: string) {
  const [hasStrip, setHasStrip] = useState(false)
  useLayoutEffect(() => {
    const area = board.current?.closest('[data-fit]')
    const below = area?.querySelector('[data-fit-below]')
    if (!area || !below) return undefined
    const update = () => setHasStrip(fit(area, below, counts.split(' ').map(Number)))
    // Neither of them depends on the height of a row.
    const observer = new ResizeObserver(update)
    observer.observe(area)
    observer.observe(below)
    update()
    return () => observer.disconnect()
  }, [board, counts])
  return hasStrip
}

/** The height of a perk in pixels. Any lower, and names in two lines would touch each other. */
const [LOWEST, HIGHEST] = [31, 52]
/** What it is where not even the lowest is enough, so the board has to scroll anyway. */
const SCROLLING = 38
/** Fingers never get less than this. */
const TOUCH = 44
/** A name of two lines and the note below it. */
const NOTED = 46
/** Of the panel around the board. */
const BORDERS = 2

/**
 * Shares out the height that is there among the perks, so that none of a roll hides below the edge
 * of the window. Small screens scroll the whole page instead. Returns whether the columns take
 * several rows that are not all in view.
 */
function fit(area: Element, below: Element, counts: number[]) {
  const board = area.querySelector<HTMLElement>('[data-board]')!
  /** For each row of columns how many perks the longest has, and how high they are now. */
  const lines = new Map<number, [count: number, height: number]>()
  for (const [index, column] of board.querySelectorAll('[data-column]').entries()) {
    const top = Math.round(column.getBoundingClientRect().top)
    const perks = [...column.querySelectorAll<HTMLElement>('.perk-row')]
    const height = perks.reduce((sum, { offsetHeight }) => sum + offsetHeight, 0)
    const [most = 0, highest = 0] = lines.get(top) ?? []
    lines.set(top, [Math.max(most, counts[index]!), Math.max(highest, height)])
  }
  if (isSmallScreen()) {
    board.style.removeProperty('--row')
    delete board.dataset.rows
    delete board.dataset.flat
    return lines.size > 1
  }
  const [count, height] = [...lines.values()].reduce(([a, b], [c, d]) => [a + c, b + d])
  const room =
    area.clientHeight -
    below.getBoundingClientRect().height -
    parseFloat(getComputedStyle(area).rowGap) -
    BORDERS
  const scroller = board.closest('[data-scroller]')!
  // If everything fits, nobody needs the strip.
  const strip = scroller.querySelector('[data-strip]')?.getBoundingClientRect().height ?? 0
  const rest = scroller.scrollHeight - height - strip
  const [lowest, scrolling] = matchMedia('(pointer: coarse)').matches
    ? [TOUCH, TOUCH]
    : [LOWEST, SCROLLING]
  const share = Math.floor((room - rest) / count)
  const row = share < lowest ? scrolling : Math.min(share, HIGHEST)
  board.style.setProperty('--row', `${row}px`)
  board.dataset.rows = row < 40 ? 'small' : row < 48 ? 'medium' : 'large'
  board.toggleAttribute('data-flat', row < NOTED)
  return lines.size > 1 && share < lowest
}

/** Scrolls to the perks that the line goes through, wherever the board is too high for one view. */
function showStops(board: Element) {
  const list = board.closest('[data-scroller]')!
  const stops = [...board.querySelectorAll('[data-stop]')].map((stop) =>
    stop.getBoundingClientRect(),
  )
  if (stops.length === 0 || isSmallScreen()) return
  const { top, bottom } = list.getBoundingClientRect()
  const strip = list.querySelector('[data-strip]')?.getBoundingClientRect().height ?? 0
  const above = Math.min(...stops.map((stop) => stop.top)) - top - strip - 8
  const below = Math.max(...stops.map((stop) => stop.bottom)) - bottom + 24
  // The first ones matter more if not all of them fit.
  if (above < 0 || below > 0) list.scrollBy({ top: above < 0 ? above : Math.min(above, below) })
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
