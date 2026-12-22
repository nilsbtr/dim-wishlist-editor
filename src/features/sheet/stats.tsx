import type { StatPreview } from '../../domain/stats.ts'
import { cx } from '../../ui/classes.ts'
import { Info } from '../../ui/info.tsx'

const CONDITIONAL = 'A chosen perk changes this further under some condition.'

interface StatsProps {
  stats: StatPreview[]
  /** Names of the stats that the perk under the pointer would change. The others step back. */
  changed?: string[] | undefined
  /** Hashes of the stats that the chosen masterwork is about. */
  masterwork?: number[] | undefined
  className?: string
}

/**
 * What the open roll does to the weapon. Its gains are green and its losses red, and what comes from
 * the masterwork is gold.
 */
export function Stats({ stats, changed = [], masterwork = [], className }: StatsProps) {
  const bars = stats.filter(({ numeric }) => !numeric)
  const numbers = stats.filter(({ numeric }) => numeric)
  return (
    <dl className={cx('grid gap-y-2.5 text-note tight:gap-y-1 tight:leading-4', className)}>
      {[...bars, ...numbers].map((stat) => (
        <div
          key={stat.hash}
          className={cx('group/stat grid grid-cols-[1fr_auto] content-start gap-x-1.5')}
          // Text stays readable, so only its color steps back.
          data-still={(changed.length > 0 && !changed.includes(stat.name)) || undefined}
        >
          <dt
            data-tone="Exotic"
            className={cx(
              'truncate',
              masterwork.includes(stat.hash) ? 'font-medium text-tone' : 'text-quiet',
            )}
          >
            <Name>{stat.name}</Name>
            {masterwork.includes(stat.hash) && <span className="sr-only">, masterwork</span>}
          </dt>
          <Value {...stat} />
          {!stat.numeric && (
            <dd
              aria-hidden
              className="relative col-span-2 mt-1 h-1 tight:mt-0.5 overflow-hidden rounded-full bg-ink/10 transition-opacity duration-150 group-data-still/stat:opacity-45"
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
export const SHORT: Record<string, string> = {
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

/** The full name is there for screen readers, and for everybody who asks for it. */
function Name({ children: name }: { children: string }) {
  const short = SHORT[name]
  if (!short) return name
  return (
    <Info about={short} text={name} side="top" className="max-w-full truncate align-top">
      <span aria-hidden>{short}</span>
      <span className="sr-only">{name}</span>
    </Info>
  )
}

const percent = (value: number) => `${Math.min(Math.max(value, 0), 100)}%`

function Bar({ base, start, low, high }: StatPreview) {
  const piece = 'absolute inset-y-0 transition-[width,left] duration-200 ease-out'
  const kept = Math.min(start, low)
  const own = Math.min(base, kept)
  return (
    <>
      <span className={cx(piece, 'left-0 bg-ink/65')} style={{ width: percent(own) }} />
      <span
        className={cx(piece, 'bg-gold')}
        style={{ left: percent(own), width: percent(kept - own) }}
      />
      <span
        className={cx(piece, 'bg-trash')}
        style={{ left: percent(kept), width: percent(start - kept) }}
      />
      <span
        className={cx(piece, 'bg-good')}
        style={{ left: percent(start), width: percent(high - start) }}
      />
    </>
  )
}

function Value({ start, low, high, inverted, conditional }: StatPreview) {
  const [falls, rises] = [low < start, high > start]
  const [loses, gains] = inverted ? [rises, falls] : [falls, rises]
  const tone = loses && gains ? 'text-ink' : loses ? 'text-trash' : gains && 'text-good'
  return (
    <dd
      className={cx(
        'font-medium whitespace-nowrap tabular-nums group-data-still/stat:text-quiet',
        tone,
      )}
    >
      {low === high ? low : `${low}\u2013${high}`}
      {conditional && (
        <Info about="This number" text={CONDITIONAL} side="top">
          *<span className="sr-only"> can change</span>
        </Info>
      )}
    </dd>
  )
}
