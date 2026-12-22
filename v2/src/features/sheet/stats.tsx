import type { StatPreview } from '../../domain/stats.ts'
import { cx } from '../../ui/classes.ts'

/** What the open roll does to the weapon. Gains are green, losses are red. */
export function Stats({ stats }: { stats: StatPreview[] }) {
  const bars = stats.filter(({ numeric }) => !numeric)
  const numbers = stats.filter(({ numeric }) => numeric)
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-note">
      {[...bars, ...numbers].map((stat) => (
        <div key={stat.hash} className="grid grid-cols-[1fr_auto] content-start gap-x-2">
          <dt className="truncate text-quiet" title={stat.name}>
            {SHORT[stat.name] ?? stat.name}
          </dt>
          <Value {...stat} />
          {!stat.numeric && (
            <dd
              aria-hidden
              className="relative col-span-2 mt-0.5 h-1 overflow-hidden rounded-full bg-ink/10"
            >
              <Bar {...stat} />
            </dd>
          )}
        </div>
      ))}
    </dl>
  )
}

/** Names that do not fit beside their value. */
const SHORT: Record<string, string> = {
  'Airborne Effectiveness': 'Airborne',
  'Recoil Direction': 'Recoil',
  'Rounds Per Minute': 'RPM',
}

const percent = (value: number) => `${Math.min(Math.max(value, 0), 100)}%`

function Bar({ base, low, high }: StatPreview) {
  const piece = 'absolute inset-y-0 transition-[width,left] duration-150 ease-out'
  const kept = Math.min(base, low)
  return (
    <>
      <span className={cx(piece, 'left-0 bg-ink/65')} style={{ width: percent(kept) }} />
      <span
        className={cx(piece, 'bg-trash')}
        style={{ left: percent(kept), width: percent(base - kept) }}
      />
      <span
        className={cx(piece, 'bg-good')}
        style={{ left: percent(base), width: percent(high - base) }}
      />
    </>
  )
}

function Value({ base, low, high, conditional }: StatPreview) {
  const [loses, gains] = [low < base, high > base]
  const tone = loses && gains ? 'text-accent-ink' : loses ? 'text-trash' : gains && 'text-good'
  return (
    <dd className={cx('font-medium whitespace-nowrap tabular-nums', tone)}>
      {low === high ? low : `${low}–${high}`}
      {conditional && (
        <abbr title="A chosen perk also changes this under some condition" className="no-underline">
          *
        </abbr>
      )}
    </dd>
  )
}
