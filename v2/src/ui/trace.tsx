import { useLayoutEffect, useRef, useState } from 'react'

import { cx } from './classes.ts'

export type Point = [x: number, y: number]

interface Segment {
  id: string
  path: string
  ends: Point[]
  isBroken: boolean
}

interface TraceProps {
  /** For every column the place of its perk among the shown ones, if the line goes through it. */
  stops: (number | undefined)[]
  /** The column where the line breaks off. */
  brokenAt?: number | undefined
  /** Only what could be: dashed, and without the light. */
  isGhost?: boolean
  /** Leaves out everything that does not touch this column. */
  around?: number | undefined
  /** Sends a light along the line, as far as it goes. */
  isRunning?: boolean
  className?: string | undefined
}

/**
 * Joins one perk per column with a line, so a roll reads as one thing. Lies above the columns of
 * the element around it and leaves out columns that wrapped into another row.
 */
export function Trace(props: TraceProps) {
  const { stops, brokenAt = Infinity, isGhost, around, isRunning, className } = props
  const svg = useRef<SVGSVGElement>(null)
  const [segments, setSegments] = useState<Segment[]>([])
  useLayoutEffect(() => {
    const board = svg.current?.parentElement
    if (!board) return undefined
    const update = () => setSegments(measure(board, stops, brokenAt, around))
    // Also reports the size once at the start.
    const observer = new ResizeObserver(update)
    observer.observe(board)
    update()
    return () => observer.disconnect()
  }, [stops, brokenAt, around])

  return (
    <svg ref={svg} aria-hidden className={cx(threadClass, 'z-2', className)}>
      {segments.map(({ id, path, ends, isBroken }, index) => (
        <Thread
          key={`${id}${isBroken}`}
          path={path}
          ends={ends}
          delay={index * STEP}
          look={isGhost ? 'ghost' : isBroken ? 'broken' : 'solid'}
          isRunning={isRunning === true && !isBroken}
        />
      ))}
    </svg>
  )
}

/** Covers the element whose parts are joined. */
export const threadClass =
  'pointer-events-none absolute inset-0 size-full overflow-visible transition-colors duration-200'

/** How much later each part of a line starts, in milliseconds. */
export const STEP = 60

const LOOKS = {
  solid: 'animate-draw [stroke-dasharray:1]',
  /** The rest of a line after the point where it broke off. */
  broken: '[stroke-dasharray:3_4]',
  ghost: '[stroke-dasharray:3_4]',
}
const OPACITY = { solid: 1, broken: 0.4, ghost: 0.75 }

interface ThreadProps {
  path: string
  ends: Point[]
  look: keyof typeof LOOKS
  /** When it starts to draw itself. */
  delay: number
  isRunning: boolean
}

/** One piece of a line, from perk to perk or from a perk to its roll. */
export function Thread({ path, ends, look, delay, isRunning }: ThreadProps) {
  const isSolid = look === 'solid'
  const line = {
    d: path,
    pathLength: isSolid ? 1 : undefined,
    className: cx('fill-none stroke-current transition-[d] duration-200 ease-out', LOOKS[look]),
    // Only browsers that know the property move the line, all others just draw it anew.
    style: { d: `path("${path}")`, animationDelay: `${delay}ms` },
  }
  return (
    <g opacity={OPACITY[look]} className={look === 'ghost' ? 'animate-appear' : undefined}>
      {isSolid && <path {...line} strokeWidth={5} opacity={0.15} />}
      <path {...line} strokeWidth={1.5} opacity={0.9} />
      {isRunning && (
        <path
          d={path}
          pathLength={1}
          strokeWidth={4}
          strokeLinecap="round"
          className="animate-run fill-none stroke-[color-mix(in_oklab,currentColor,white_45%)] [stroke-dasharray:0.45_2]"
          style={{ animationDelay: `${delay}ms` }}
        />
      )}
      {ends.map(([x, y], end) => (
        <circle
          key={end === 0 ? 'from' : 'to'}
          r={2.5}
          className="fill-current transition-[translate] duration-200 ease-out"
          style={{ translate: `${x}px ${y}px` }}
        />
      ))}
    </g>
  )
}

export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

/** Above the name of a column that the line passes, and below its last perk. */
const [ABOVE, BELOW] = [4, 8]
/** Beside the outermost columns, and above the next row of them. */
const [OUTSIDE, BETWEEN] = [6, 9]

/**
 * The way from one point to another past some boxes. It goes straight on wherever they leave room,
 * so it never looks as if it wanted to frame one of them.
 */
export function wayPast(start: Point, end: Point, between: [x: number, x: number], boxes: Box[]) {
  const [from, to] = [start[1], end[1]]
  if (boxes.length === 0) return rounded([start, [between[0], from], [between[1], to], end])
  const top = Math.min(...boxes.map((box) => box.top)) - ABOVE
  const bottom = Math.max(...boxes.map((box) => box.bottom)) + BELOW
  const detour = (y: number) => Math.abs(y - from) + Math.abs(y - to)
  const [lane = top] = [from, to, bottom, top]
    .filter((y) => y >= bottom || y <= top)
    .toSorted((a, b) => detour(a) - detour(b))
  return throughLane(start, end, between, lane)
}

/** Leaves its column, goes along at the height of the lane and turns to where it ends. */
const throughLane = (start: Point, end: Point, [leave, arrive]: Point, lane: number) =>
  rounded([start, [leave, start[1]], [leave, lane], [arrive, lane], [arrive, end[1]], end])

function measure(
  board: Element,
  stops: (number | undefined)[],
  brokenAt: number,
  around: number | undefined,
): Segment[] {
  const origin = board.getBoundingClientRect()
  const columns = [...board.querySelectorAll('[data-column]')].map((element, index) => {
    const { left, right, top, bottom, width } = element.getBoundingClientRect()
    const row = element.querySelectorAll('.perk-row')[stops[index] ?? -1]?.getBoundingClientRect()
    return {
      index,
      left: left - origin.left,
      right: right - origin.left,
      top: top - origin.top,
      bottom: bottom - origin.top,
      row: width > 0 &&
        row && {
          left: row.left - origin.left,
          right: row.right - origin.left,
          y: row.top + row.height / 2 - origin.top,
        },
    }
  })
  const through = columns.flatMap(({ row, ...column }) => (row ? { ...column, row } : []))
  /** Halfway to the next column in the same row, or just outside of the last one. */
  const gutter = (column: (typeof columns)[number], side: 1 | -1) => {
    const next = columns[column.index + side]
    const edge = side > 0 ? column.right : column.left
    if (!next || Math.abs(next.top - column.top) > 2) return edge + side * OUTSIDE
    return (edge + (side > 0 ? next.left : next.right)) / 2
  }
  return through.slice(1).flatMap((to, position): Segment[] => {
    const from = through[position]!
    if (around !== undefined && from.index !== around && to.index !== around) return []
    const start: Point = [from.row.right, from.row.y]
    const end: Point = [to.row.left, to.row.y]
    const between: Point = [gutter(from, 1), gutter(to, -1)]
    const isBelow = Math.abs(to.top - from.top) > 2
    // Phones have one column per row, which leaves no room beside them.
    if (isBelow && to.right - to.left > origin.width * 0.75) return []
    return [
      {
        id: `${from.index}-${to.index}`,
        path: isBelow
          ? throughLane(start, end, between, to.top - BETWEEN)
          : wayPast(start, end, between, columns.slice(from.index + 1, to.index)),
        ends: [start, end],
        isBroken: to.index >= brokenAt || from.index >= brokenAt,
      },
    ]
  })
}

const RADIUS = 6

/** A path through all points with round corners. It always has the same parts, so it can move. */
export function rounded(points: Point[], radius = RADIUS) {
  return points
    .map(([x, y], index) => {
      const [before, after] = [points[index - 1], points[index + 1]]
      if (!before) return `M${x} ${y}`
      if (!after) return `L${x} ${y}`
      const [fromX, fromY] = towards([x, y], before, radius)
      const [toX, toY] = towards([x, y], after, radius)
      return `L${fromX} ${fromY}Q${x} ${y} ${toX} ${toY}`
    })
    .join('')
}

function towards([x, y]: Point, [toX, toY]: Point, radius: number): Point {
  const distance = Math.hypot(toX - x, toY - y)
  const part = distance > 0 ? Math.min(radius, distance / 2) / distance : 0
  return [x + (toX - x) * part, y + (toY - y) * part]
}
