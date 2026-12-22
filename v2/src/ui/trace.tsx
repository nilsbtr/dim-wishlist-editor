import { useLayoutEffect, useRef, useState } from 'react'

import { cx } from './classes.ts'

type Point = [x: number, y: number]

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
  className?: string | undefined
}

/**
 * Joins one perk per column with a line, so a roll reads as one thing. Lies above the columns of
 * the element around it and leaves out columns that wrapped into another row.
 */
export function Trace({ stops, brokenAt = Infinity, className }: TraceProps) {
  const svg = useRef<SVGSVGElement>(null)
  const [segments, setSegments] = useState<Segment[]>([])
  useLayoutEffect(() => {
    const board = svg.current?.parentElement
    if (!board) return undefined
    const update = () => setSegments(measure(board, stops, brokenAt))
    // Also reports the size once at the start.
    const observer = new ResizeObserver(update)
    observer.observe(board)
    update()
    return () => observer.disconnect()
  }, [stops, brokenAt])

  return (
    <svg
      ref={svg}
      aria-hidden
      className={cx(
        'pointer-events-none absolute inset-0 z-2 size-full overflow-visible transition-colors duration-200',
        className,
      )}
    >
      {segments.map(({ id, path, ends, isBroken }, index) => {
        const line = {
          d: path,
          pathLength: isBroken ? undefined : 1,
          className: cx(
            'fill-none stroke-current transition-[d] duration-200 ease-out',
            isBroken ? '[stroke-dasharray:3_4]' : 'animate-draw [stroke-dasharray:1]',
          ),
          // Only browsers that know the property move the line, all others just draw it anew.
          style: { d: `path("${path}")`, animationDelay: `${index * 60}ms` },
        }
        return (
          <g key={`${id}${isBroken}`} opacity={isBroken ? 0.4 : 1}>
            {!isBroken && <path {...line} strokeWidth={5} opacity={0.15} />}
            <path {...line} strokeWidth={1.5} opacity={0.9} />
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
      })}
    </svg>
  )
}

/** Above the name of a column that the line leaves out. */
const BRIDGE = 4

function measure(board: Element, stops: (number | undefined)[], brokenAt: number): Segment[] {
  const origin = board.getBoundingClientRect()
  const columns = [...board.querySelectorAll('[data-column]')].map((element, index) => {
    const { left, right, top, width } = element.getBoundingClientRect()
    const row = element.querySelectorAll('.perk-row')[stops[index] ?? -1]?.getBoundingClientRect()
    return {
      index,
      left: left - origin.left,
      right: right - origin.left,
      top: top - origin.top,
      row: width > 0 &&
        row && {
          left: row.left - origin.left,
          right: row.right - origin.left,
          y: row.top + row.height / 2 - origin.top,
        },
    }
  })
  const through = columns.flatMap(({ row, ...column }) => (row ? { ...column, row } : []))
  return through.slice(1).flatMap((to, position): Segment[] => {
    const from = through[position]!
    if (Math.abs(to.top - from.top) > 2) return []
    const leave = (from.right + columns[from.index + 1]!.left) / 2
    const arrive = (columns[to.index - 1]!.right + to.left) / 2
    const start: Point = [from.row.right, from.row.y]
    const end: Point = [to.row.left, to.row.y]
    const over = from.top - BRIDGE
    const detour: Point[] =
      to.index > from.index + 1
        ? [
            [leave, over],
            [arrive, over],
          ]
        : []
    return [
      {
        id: `${from.index}-${to.index}`,
        path: rounded([start, [leave, start[1]], ...detour, [arrive, end[1]], end]),
        ends: [start, end],
        isBroken: to.index >= brokenAt || from.index >= brokenAt,
      },
    ]
  })
}

const RADIUS = 6

/** A path through all points with round corners. It always has the same parts, so it can move. */
function rounded(points: Point[]) {
  return points
    .map(([x, y], index) => {
      const [before, after] = [points[index - 1], points[index + 1]]
      if (!before) return `M${x} ${y}`
      if (!after) return `L${x} ${y}`
      const [fromX, fromY] = towards([x, y], before)
      const [toX, toY] = towards([x, y], after)
      return `L${fromX} ${fromY}Q${x} ${y} ${toX} ${toY}`
    })
    .join('')
}

function towards([x, y]: Point, [toX, toY]: Point): Point {
  const distance = Math.hypot(toX - x, toY - y)
  const part = distance > 0 ? Math.min(RADIUS, distance / 2) / distance : 0
  return [x + (toX - x) * part, y + (toY - y) * part]
}
