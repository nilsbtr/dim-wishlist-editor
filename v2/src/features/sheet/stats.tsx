import type { StatPreview } from '../../domain/stats.ts'
import { cx } from '../../ui/classes.ts'

/** What the open roll does to the weapon. Gains are lit, losses leave an empty outline. */
export function Stats({ stats }: { stats: StatPreview[] }) {
  const bars = stats.filter(({ numeric }) => !numeric)
  const numbers = stats.filter(({ numeric }) => numeric)
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-note">
      {[...bars, ...numbers].map((stat) => (
        <div key={stat.hash}>
          <div className="flex justify-between gap-2">
            <dt className="truncate text-quiet font-stretch-80%">{stat.name}</dt>
            <Value {...stat} />
          </div>
          {!stat.numeric && (
            <dd aria-hidden className="relative mt-0.5 h-1 bg-ink/12">
              <Bar {...stat} />
            </dd>
          )}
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
      <span className={cx(piece, 'left-0 bg-ink/70')} style={{ width: percent(kept) }} />
      <span
        className={cx(piece, 'border border-ink/50')}
        style={{ left: percent(kept), width: percent(base - kept) }}
      />
      <span
        className={cx(piece, 'bg-light shadow-[0_0_10px_var(--light)]')}
        style={{ left: percent(base), width: percent(high - base) }}
      />
    </>
  )
}

function Value({ base, low, high, conditional }: StatPreview) {
  const changed = low !== base || high !== base
  return (
    <dd className={cx('whitespace-nowrap', changed && 'font-bold text-light')}>
      {low === high ? low : `${low}–${high}`}
      {conditional && (
        <abbr title="A chosen perk also changes this under some condition" className="no-underline">
          *
        </abbr>
      )}
    </dd>
  )
}
