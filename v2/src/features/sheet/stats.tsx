import type { StatPreview } from '../../domain/stats.ts'
import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'

const CONDITIONAL = 'A chosen perk changes this further under some condition.'

interface StatsProps {
  stats: StatPreview[]
  className?: string
}

/** What the open roll does to the weapon. Gains are green, losses are red. */
export function Stats({ stats, className }: StatsProps) {
  const bars = stats.filter(({ numeric }) => !numeric)
  const numbers = stats.filter(({ numeric }) => numeric)
  return (
    <dl className={cx('grid gap-y-2.5 text-note short:gap-y-1.5', className)}>
      {[...bars, ...numbers].map((stat) => (
        <div key={stat.hash} className="grid grid-cols-[1fr_auto] content-start gap-x-1.5">
          <dt className="truncate text-quiet">
            <Name>{stat.name}</Name>
          </dt>
          <Value {...stat} />
          {!stat.numeric && (
            <dd
              aria-hidden
              className="relative col-span-2 mt-1 h-1 overflow-hidden rounded-full bg-ink/10"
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
  'Aim Assistance': 'Aim assist',
  'Ammo Capacity': 'Capacity',
  'Ammo Generation': 'Ammo gen.',
  'Blast Radius': 'Blast',
  'Charge Rate': 'Charge',
  'Charge Time': 'Charge',
  'Cooling Efficiency': 'Cooling',
  'Draw Time': 'Draw',
  'Guard Endurance': 'Endurance',
  'Guard Resistance': 'Resistance',
  'Heat Generated': 'Heat',
  'Recoil Direction': 'Recoil',
  Magazine: 'Mag',
  'Reload Speed': 'Reload',
  'Rounds Per Minute': 'RPM',
  'Shield Duration': 'Shield',
  'Swing Speed': 'Swing',
}

/** The full name follows for screen readers, and for a pointer that rests on it. */
function Name({ children: name }: { children: string }) {
  const short = SHORT[name]
  if (!short) return name
  return (
    <Hint text={name} side="top">
      <span className="cursor-help">
        <span aria-hidden>{short}</span>
        <span className="sr-only">{name}</span>
      </span>
    </Hint>
  )
}

const percent = (value: number) => `${Math.min(Math.max(value, 0), 100)}%`

function Bar({ base, low, high }: StatPreview) {
  const piece = 'absolute inset-y-0 transition-[width,left] duration-200 ease-out'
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
      {low === high ? low : `${low}\u2013${high}`}
      {conditional && (
        <Hint text={CONDITIONAL} side="top">
          <span className="cursor-help">
            *<span className="sr-only"> {CONDITIONAL}</span>
          </span>
        </Hint>
      )}
    </dd>
  )
}
