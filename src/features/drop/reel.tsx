import { Check, Minus, X } from 'lucide-react'
import type { CSSProperties } from 'react'

import type { PerkColumn, PerkOption } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import type { Verdict } from '../../domain/roll.ts'
import { cx } from '../../ui/classes.ts'
import { iconLook, PerkIcon } from '../../ui/game-icon.tsx'
import { columnClass } from '../../ui/perk-row.tsx'
import { STEP } from '../../ui/trace.tsx'

/** What one perk of a copy means for the roll it is compared with. */
export interface Outcome {
  /** Undefined if the roll asks for nothing in this column. */
  fits: boolean | undefined
  /** The perks the roll asks for, most wanted first. */
  asked: string[]
}

interface ReelProps {
  column: PerkColumn
  /** What the copy has here. More than one only if every copy comes with all of them. */
  dropped: PerkOption[]
  /** Reels stop one after the other. */
  index: number
  stopped: boolean
  /** Known once all reels have stopped. */
  outcome: Outcome | undefined
  /** Perks of a trash roll light up in its color. */
  verdict: Verdict | undefined
  onStop: () => void
}

const reelClass = cx(columnClass, 'flex h-full flex-col overflow-hidden tray')
const perkClass =
  'flex h-14 items-center gap-2.5 pr-2.5 pl-2 @max-[9.5rem]/column:gap-1.5 @max-[9.5rem]/column:pr-1 @max-[9.5rem]/column:pl-1.5 @max-[8rem]/column:justify-center @max-[8rem]/column:px-1 lg:max-xl:h-12 short:h-12'
/** Two lines where the name of a perk would not fit beside "Needs". */
const meaningClass =
  'flex min-h-7 grow items-center border-t border-line/70 px-2.5 text-note text-quiet @max-[13rem]/column:min-h-10 @max-[13rem]/column:leading-4 @max-[9rem]/column:px-1.5 @max-[8rem]/column:tracking-tight @max-[6rem]/column:wrap-anywhere @max-[6rem]/column:hyphens-auto'

/** Keeps the place of a column until the first copy drops. */
export const EmptyReel = () => (
  <div className={reelClass}>
    <div className={perkClass} />
    <div className={meaningClass} />
  </div>
)

/** One column of a dropped copy. Its perks run by until one of them stops. */
export function Reel(props: ReelProps) {
  const { column, dropped, index, stopped, outcome, verdict, onStop } = props
  const [first] = dropped
  if (!first) return null
  const passing = stopped ? [] : passingBy(column, 9 + index * 3)
  return (
    <div
      data-verdict={verdict}
      // The light of the line above passes one column after the other.
      style={{ '--late': `${index * STEP}ms` } as CSSProperties}
      className={reelClass}
    >
      <div className={perkClass}>
        <div
          className={cx(
            'h-full shrink-0 py-2 lg:max-xl:py-1 short:py-1',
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
            <span className={cx('flex *:delay-(--late)', stopped && 'animate-pop')}>
              <PerkIcon
                plug={first.plug}
                lit={outcome?.fits ? 'first' : undefined}
                {...iconLook(column)}
              />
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
            'line-clamp-2 min-w-0 text-small leading-4.5 font-medium transition-opacity duration-200 @max-[8rem]/column:sr-only @max-[11rem]/column:text-note @max-[11rem]/column:leading-4 @max-[9.5rem]/column:tracking-tight',
            !stopped && 'opacity-0',
          )}
        >
          {first.name}
          {dropped.length > 1 && (
            <span className="font-normal text-quiet"> +{dropped.length - 1}</span>
          )}
        </p>
      </div>
      <p className={meaningClass}>
        {outcome && (
          <span className="flex min-w-0 animate-rise items-center gap-1.5 @max-[8rem]/column:gap-1 [animation-delay:var(--late)] [animation-duration:160ms]">
            <Meaning {...outcome} />
          </span>
        )}
      </p>
    </div>
  )
}

const symbol = { size: 14, strokeWidth: 2.5, 'aria-hidden': true } as const

function Meaning({ fits, asked }: Outcome) {
  if (fits === undefined)
    return (
      <>
        <Minus {...symbol} className="shrink-0 opacity-70" />
        <span className="truncate">
          Any<span className="@max-[7.5rem]/column:sr-only"> is fine</span>
        </span>
      </>
    )
  if (fits)
    return (
      <>
        <Check {...symbol} className="shrink-0 text-ink" />
        <span className="font-semibold text-ink">Fits</span>
      </>
    )
  const [first, ...others] = asked
  return (
    <>
      <X {...symbol} className="shrink-0 text-ink" />
      <span className="line-clamp-1 @max-[13rem]/column:line-clamp-2">
        <span className="@max-[9rem]/column:sr-only">Needs </span>
        <span className="font-semibold text-ink">{first}</span>
        {others.length > 0 && (
          <span className="@max-[9rem]/column:sr-only">{` or ${plural(others.length, 'other')}`}</span>
        )}
      </span>
    </>
  )
}

/** The perks of the column over and over, so the strip is long enough. */
const passingBy = ({ options }: PerkColumn, count: number) =>
  Array.from({ length: count }, (_, index) => options[(index * 3 + 1) % options.length]!)
