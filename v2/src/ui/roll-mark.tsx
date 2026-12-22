import type { PerkColumn } from '../domain/armory.ts'
import { chosenOptions, type RollBody } from '../domain/roll.ts'
import { cx } from './classes.ts'
import { type Point, rounded } from './trace.tsx'

const [WIDTH, HEIGHT, EDGE] = [44, 30, 4]
/** How far to the side a line turns before it gets to its perk. */
const RADIUS = 2.5

export interface RollMarkProps {
  columns: PerkColumn[]
  roll: Pick<RollBody, 'perks' | 'verdict'>
  className?: string
}

/**
 * The line of a roll across the board as a small symbol. Every column is a rule, and the line has
 * the height that the first choice has on the weapon's page, so a roll can be told by its shape.
 */
export function RollMark({ columns, roll, className }: RollMarkProps) {
  const step = columns.length > 1 ? (WIDTH - 2 * EDGE) / (columns.length - 1) : 0
  const stops = columns.flatMap((column, index): Point[] => {
    const [first] = chosenOptions(column, roll.perks)
    if (!first) return []
    const last = column.options.length - 1
    const height = last > 0 ? column.options.indexOf(first) / last : 0.5
    return [[EDGE + index * step, EDGE + height * (HEIGHT - 2 * EDGE)]]
  })
  const way = stops.flatMap(([x, y], index): Point[] => {
    const before = stops[index - 1]
    // It turns right before the next stop, as it does between the columns.
    const turn = x - step / 2
    return before
      ? [
          [turn, before[1]],
          [turn, y],
          [x, y],
        ]
      : [[x, y]]
  })
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      aria-hidden
      data-verdict={roll.verdict}
      className={cx('h-7.5 w-11 shrink-0 text-accent-line', className)}
    >
      {columns.map(({ socket }, index) => (
        <path
          key={socket}
          d={`M${EDGE + index * step} 2V${HEIGHT - 2}`}
          className="stroke-ink/18"
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      ))}
      <path
        d={rounded(way, RADIUS)}
        fill="none"
        stroke="currentColor"
        strokeWidth={5}
        opacity={0.16}
      />
      <path d={rounded(way, RADIUS)} fill="none" stroke="currentColor" strokeWidth={1.5} />
      {stops.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r={2.4} fill="currentColor" />
      ))}
    </svg>
  )
}
