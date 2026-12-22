import type { ReactNode } from 'react'

import type { PerkColumn, PerkOption } from '../domain/armory.ts'
import { cx } from './classes.ts'
import { iconLook, litAt, PerkIcon, Rank } from './game-icon.tsx'

/** A perk that can be picked. Works on any button. */
export const perkRowClass = (lit: boolean) =>
  cx(
    'perk-row group flex min-h-11 w-full min-w-0 items-center gap-2 rounded-md py-0.5 pr-0.5 pl-1.5 text-left transition-colors focus-visible:outline-offset-0 max-lg:min-h-12',
    !lit && 'hover:bg-ink/7',
  )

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
}

/** Symbol, name and place in the order of preference. */
export function PerkFace({ column, option, picked, popped, status, found }: PerkFaceProps) {
  const rank = picked.indexOf(option)
  const lit = litAt(rank)
  // The dashed outline already says it, which leaves two lines for the name.
  const isQuiet = option.status === 'unlikely'
  return (
    <>
      <span className={cx('relative flex', popped && 'animate-pop')}>
        <PerkIcon plug={option.plug} lit={lit} {...iconLook(column)} unlikely={isQuiet} />
        {picked.length > 1 && lit && <Rank>{rank + 1}</Rank>}
      </span>
      <span className="min-w-0 text-small leading-4.5 font-medium tracking-[-0.01em]">
        <span
          className={cx(
            status && !isQuiet ? 'block truncate' : 'line-clamp-2 [overflow-wrap:anywhere]',
            !lit && 'text-ink/85 group-hover:text-ink',
            // They are wider than a narrow column.
            LONG_WORD.test(option.name) && 'text-note leading-4.5',
            found && 'underline decoration-accent-ink decoration-2 underline-offset-3',
          )}
        >
          {/* A name should not break at its hyphen, or "Armor-Piercing Rounds" needs three lines. */}
          {option.name.replaceAll('-', '\u2011')}
        </span>
        {status && (
          <span className={isQuiet ? 'sr-only' : 'block truncate text-note font-normal text-quiet'}>
            {' '}
            {status}
          </span>
        )}
      </span>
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
}

/** A fine line leads from the name of the column to what is chosen in it. */
export const ColumnHead = ({ label, picked, status }: ColumnHeadProps) => (
  <div className="flex h-8 items-center gap-2.5 px-1 pb-1.5">
    <p className="shrink-0 text-small font-semibold">{label}</p>
    <span
      aria-hidden
      className={cx(
        'h-px min-w-0 grow bg-linear-90 from-transparent transition-colors duration-200',
        picked > 0 ? 'to-accent/60' : 'to-line',
      )}
    />
    {picked > 0 ? (
      <span className="grid h-6 min-w-6 place-items-center rounded-full border border-accent/60 bg-accent/10 px-1.5 text-note font-semibold text-accent-ink tabular-nums">
        {picked}
        <span className="sr-only"> picked</span>
      </span>
    ) : (
      <span className="shrink-0 text-note text-quiet">{status ?? 'Any'}</span>
    )}
  </div>
)
