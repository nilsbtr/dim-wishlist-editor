import type { CSSProperties, ReactNode } from 'react'

import type { PerkColumn, PerkOption } from '../domain/armory.ts'
import { isPart, type Verdict } from '../domain/roll.ts'
import { type Mark, MarkTag } from './badge.tsx'
import { cx } from './classes.ts'
import { iconLook, litAt, PerkIcon, Rank } from './game-icon.tsx'

/** Around a column of perks. Everything in it gets smaller when the column gets narrow. */
export const columnClass = '@container/column min-w-0'

const isTrait = ({ label }: Pick<PerkColumn, 'label'>) => label.startsWith('Trait')
/** More perks than this would not fit on a laptop with large rows. */
const MANY = 10

/**
 * Players choose a weapon for its traits, so those are larger than the parts of the gun. `sizeOf`
 * is for `data-size` of a column, see `theme.css`.
 */
export function sizeOf(column: PerkColumn, all: PerkColumn[]) {
  const traits = all.filter(isTrait)
  if (all.length > 5 || traits.length === 0) return undefined
  if (!isTrait(column)) return 'small'
  return traits.every(({ options }) => options.length <= MANY) ? 'large' : undefined
}

/** Where there is room for all columns in one row, as long as names fit. */
const ONE_ROW: Record<number, string> = {
  1: '',
  2: '@min-[20rem]:grid-cols-(--widths)',
  3: '@min-[32rem]:grid-cols-(--widths)',
  4: '@min-[44rem]:grid-cols-(--widths)',
  5: '@min-[54rem]:grid-cols-(--widths)',
  6: '@min-[58rem]:grid-cols-(--widths)',
  7: '@min-[67rem]:grid-cols-(--widths)',
}

/** The grid for the columns of a weapon, wherever they are. */
export function gridOf(columns: PerkColumn[]) {
  const count = columns.length
  const hasTraits = count < 6 && columns.some(isTrait)
  const widthOf = (column: PerkColumn) =>
    !hasTraits ? 1 : isTrait(column) ? 1.22 : isPart(column) ? 0.92 : 0.86
  return {
    className: cx(
      count < 6
        ? 'sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]'
        : 'sm:grid-cols-[repeat(var(--half),minmax(0,1fr))]',
      ONE_ROW[count],
    ),
    style: {
      // On wide screens a few columns should not drift apart.
      maxWidth: `${count * 20}rem`,
      '--half': Math.ceil(count / 2),
      '--widths': columns.map((column) => `minmax(0,${widthOf(column)}fr)`).join(' '),
    } as CSSProperties,
  }
}

/** A perk that can be picked. Works on any button. */
export const perkRowClass = (lit: boolean) =>
  cx(
    'perk-row group relative flex min-h-(--row,2.75rem) w-full min-w-0 touch-manipulation items-center gap-2 rounded-md py-0.5 pr-1.5 pl-1.5 text-left transition-colors select-none focus-visible:outline-offset-0 @max-[9.5rem]/column:gap-1.5 @max-[9.5rem]/column:pr-0.5 @max-[9.5rem]/column:pl-1',
    !lit && 'hover:bg-ink/7',
  )

/** What a test copy has in one column of the board. */
export interface DropMark {
  perk: string
  mark: Mark
  /** The roll that asks for something in this column. */
  roll?: string
  /** When to show it, in milliseconds. */
  delay?: number
}

interface PerkFaceProps {
  column: Pick<PerkColumn, 'label'>
  option: PerkOption
  /** All picked perks of the column, most wanted first. */
  picked: PerkOption[]
  /** It was picked just now. */
  popped: boolean
  /** Below the name. */
  status?: ReactNode
  /** Points it out, because a search asked for it. */
  found?: boolean
  /** A test copy has this perk. */
  drop?: DropMark | undefined
  /** Steps back behind the perks of a test copy. */
  faded?: boolean
}

/** Symbol, name and place in the order of preference. */
export function PerkFace(props: PerkFaceProps) {
  const { column, option, picked, popped, status, found, drop, faded } = props
  const rank = picked.indexOf(option)
  const lit = litAt(rank)
  // The dashed outline already says it, which leaves two lines for the name.
  const isQuiet = option.status === 'unlikely'
  return (
    <>
      <span
        className={cx(
          'relative flex transition-opacity duration-200',
          popped && 'animate-pop',
          faded && 'opacity-50',
        )}
      >
        <PerkIcon plug={option.plug} lit={lit} {...iconLook(column)} unlikely={isQuiet} />
        {picked.length > 1 && lit && <Rank>{rank + 1}</Rank>}
      </span>
      <span className="perk-name min-w-0 tracking-[-0.01em]">
        <span
          className={cx(
            status && !isQuiet ? 'block truncate' : 'line-clamp-2',
            faded ? 'text-quiet' : !lit && 'text-ink/85 group-hover:text-ink',
            // They can be wider than a narrow column.
            LONG_WORD.test(option.name) && 'max-w-full text-[0.93em] hyphens-auto',
            found && 'underline decoration-accent-ink decoration-2 underline-offset-3',
          )}
        >
          {option.name}
        </span>
        {status && (
          <span className={isQuiet ? 'sr-only' : 'block truncate text-note font-normal text-quiet'}>
            {' '}
            {status}
          </span>
        )}
      </span>
      {drop && <span className="sr-only"> Dropped.</span>}
      {drop?.roll && (
        <MarkTag mark={drop.mark} delay={drop.delay} className="right-1">
          {drop.roll}
          <span className="sr-only">
            {drop.mark === 'misses' ? ' does not want it' : ' wants it'}
          </span>
        </MarkTag>
      )}
    </>
  )
}

const LONG_WORD = /\S{13}/

interface ColumnHeadProps {
  label: string
  /** How many perks of the column are chosen. */
  picked: number
  /** What applies to all of its perks. */
  status?: string | undefined
  /** What the roll is, because "must have" makes no sense for trash. */
  verdict?: Verdict | undefined
  /** The export also takes copies that have something else here. */
  isOptional?: boolean
}

/** Such names only leave room for a number in a narrow column. */
const LONG_LABEL = 12

/**
 * A fine line leads from the name of the column to what the roll asks for in it. The words say how
 * rolls work: one of the perks in a column, but something from every column.
 */
export function ColumnHead(props: ColumnHeadProps) {
  const { label, picked, status, verdict, isOptional } = props
  const one = verdict === 'trash' ? 'Has this' : isOptional ? 'Wanted' : 'Must have'
  // Picked or not, every copy has it.
  const words =
    status === 'Always' ? status : picked > 1 ? `One of ${picked}` : picked > 0 ? one : status
  const isLong = label.length >= LONG_LABEL
  return (
    <div className="flex h-8 items-center gap-2.5 px-1 pb-1.5 @max-[9.5rem]/column:gap-1.5">
      <p className="column-name min-w-0 shrink-0 font-semibold">{label}</p>
      <span
        aria-hidden
        className={cx(
          'h-px min-w-0 grow bg-linear-90 from-transparent transition-colors duration-200',
          picked > 0 ? 'to-accent/60' : 'to-line',
        )}
      />
      {picked > 0 ? (
        <>
          <span
            className={cx(
              'shrink-0 text-note font-medium text-accent-ink',
              isLong ? '@max-[12.5rem]/column:hidden' : '@max-[9.5rem]/column:hidden',
            )}
          >
            {words}
          </span>
          <span
            className={cx(
              'hidden h-6 min-w-6 place-items-center rounded-full border border-accent/60 bg-accent/10 px-1.5 text-note font-semibold text-accent-ink tabular-nums',
              isLong ? '@max-[12.5rem]/column:grid' : '@max-[9.5rem]/column:grid',
            )}
          >
            {picked}
            <span className="sr-only"> picked</span>
          </span>
        </>
      ) : (
        <span className="shrink-0 text-note text-quiet">
          {words ?? (
            <>
              Any
              <span
                className={cx(
                  isLong ? '@max-[12.5rem]/column:sr-only' : '@max-[9.5rem]/column:sr-only',
                )}
              >
                thing
              </span>
            </>
          )}
        </span>
      )}
    </div>
  )
}
