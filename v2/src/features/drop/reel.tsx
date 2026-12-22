import type { CSSProperties } from 'react'

import type { PerkColumn, PerkOption } from '../../domain/armory.ts'
import type { Verdict } from '../../domain/roll.ts'
import { cx } from '../../ui/classes.ts'
import { iconLook, type Lit, PerkIcon } from '../../ui/game-icon.tsx'
import { columnClass } from '../../ui/perk-row.tsx'

interface ReelProps {
  column: PerkColumn
  /** What the copy has here. More than one only if every copy comes with all of them. */
  dropped: PerkOption[]
  /** Reels stop one after the other. */
  index: number
  stopped: boolean
  lit: Lit
  /** Perks of a trash roll light up in its color. */
  verdict: Verdict | undefined
  /** What it means for the roll. */
  note: string | undefined
  onStop: () => void
}

/** One column of a dropped copy. Its perks run by until one of them stops. */
export function Reel(props: ReelProps) {
  const { column, dropped, index, stopped, lit, verdict, note, onStop } = props
  const [first] = dropped
  if (!first) return null
  const passing = stopped ? [] : passingBy(column, 9 + index * 3)
  return (
    <div
      data-verdict={verdict}
      className={cx(columnClass, 'h-15 overflow-hidden tray lg:max-xl:h-13')}
    >
      <div className="flex h-full items-center gap-2.5 pr-2.5 pl-2 @max-[9rem]/column:justify-center @max-[9rem]/column:px-1">
        <div
          className={cx(
            'h-full shrink-0 py-2.5 lg:max-xl:py-2',
            !stopped && 'overflow-hidden mask-y-from-65%',
          )}
          aria-hidden
        >
          <div
            className={cx('flex flex-col gap-2', !stopped && 'animate-reel')}
            // The distance to the last perk of the strip: its size and the gap.
            style={
              {
                '--strip': `${passing.length * 3}rem`,
                animationDuration: `${520 + index * 170}ms`,
              } as CSSProperties
            }
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) onStop()
            }}
          >
            <span className={cx('flex', stopped && 'animate-pop')}>
              <PerkIcon plug={first.plug} lit={stopped ? lit : undefined} {...iconLook(column)} />
            </span>
            {passing.map((option, position) => (
              // oxlint-disable-next-line react/no-array-index-key -- The strip never changes.
              <PerkIcon key={position} plug={option.plug} {...iconLook(column)} />
            ))}
          </div>
        </div>
        <p
          className={cx(
            // Where it is too narrow, the board above has the only room for names.
            'min-w-0 text-small leading-4.5 font-medium transition-opacity duration-200 @max-[9rem]/column:sr-only @max-4xl:text-note @max-4xl:leading-4',
            !stopped && 'opacity-0',
          )}
        >
          <span className="line-clamp-2">
            {first.name}
            {dropped.length > 1 && (
              <span className="font-normal text-quiet"> +{dropped.length - 1}</span>
            )}
          </span>
          {note && <span className="block truncate text-note font-normal text-quiet">{note}</span>}
        </p>
      </div>
    </div>
  )
}

/** Whether a dropped perk is one the roll asks for. */
export const noteOn = (fits: boolean | undefined) =>
  fits === undefined ? 'Any is fine' : fits ? 'Fits' : 'Does not fit'

/** The perks of the column over and over, so the strip is long enough. */
const passingBy = ({ options }: PerkColumn, count: number) =>
  Array.from({ length: count }, (_, index) => options[(index * 3 + 1) % options.length]!)
