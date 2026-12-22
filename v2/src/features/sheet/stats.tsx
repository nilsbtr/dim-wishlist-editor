import type { StatPreview } from '../../domain/stats.ts'
import { cx } from '../../ui/classes.ts'

/**
 * Bars show the weapon itself in a quiet tone. Chosen perks add in ink, and what they take away is
 * left as an outline.
 */
export function Stats({ stats }: { stats: StatPreview[] }) {
  const bars = stats.filter(({ numeric }) => !numeric)
  const numbers = stats.filter(({ numeric }) => numeric)
  return (
    <dl className="grid grid-cols-2 gap-x-7 gap-y-1 text-note max-sm:gap-x-5">
      {[...bars, ...numbers].map((stat) => (
        <div key={stat.hash} className="flex items-center gap-2">
          <dt className="min-w-0 grow truncate text-quiet font-stretch-90%">{stat.name}</dt>
          {!stat.numeric && (
            <dd aria-hidden className="relative h-1.5 w-20 shrink-0 bg-ink/10 max-sm:hidden">
              <Bar {...stat} />
            </dd>
          )}
          <Value {...stat} />
        </div>
      ))}
    </dl>
  )
}

const percent = (value: number) => `${Math.min(Math.max(value, 0), 100)}%`

function Bar({ base, low, high }: StatPreview) {
  const piece = 'absolute inset-y-0 transition-[width,left] duration-150 ease-out'
  const kept = Math.min(base, low)
  return (
    <>
      <span className={cx(piece, 'left-0 bg-quiet')} style={{ width: percent(kept) }} />
      <span
        className={cx(piece, 'border border-quiet')}
        style={{ left: percent(kept), width: percent(base - kept) }}
      />
      <span
        className={cx(piece, 'bg-ink')}
        style={{ left: percent(base), width: percent(high - base) }}
      />
    </>
  )
}

function Value({ base, low, high, conditional }: StatPreview) {
  const changed = low !== base || high !== base
  return (
    <dd className={cx('min-w-11 text-right whitespace-nowrap', changed && 'font-semibold')}>
      {low === high ? low : `${low}–${high}`}
      {conditional && (
        <abbr title="A chosen perk also changes this under some condition" className="no-underline">
          *
        </abbr>
      )}
    </dd>
  )
}
