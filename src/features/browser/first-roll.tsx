import type { Armory, PerkColumn } from '../../domain/armory.ts'
import { type ColumnPicks, mainPicks, picksOf, titleOf } from '../../domain/roll.ts'
import type { Roll } from '../../storage/db.ts'
import { UsageBadge, VerdictThumb } from '../../ui/badge.tsx'
import { cx } from '../../ui/classes.ts'
import { iconLook, PerkIcon } from '../../ui/game-icon.tsx'
import { RollMark } from '../../ui/roll-mark.tsx'

/** The picks a roll is about. A perk the search asked for stands for its column. */
const leadOf = (picks: ColumnPicks[], wanted: number[]) =>
  mainPicks(picks).map(({ column, options }) => {
    const found = options.find(({ hashes }) => hashes.some((hash) => wanted.includes(hash)))
    return { column, options, isFound: found !== undefined, shown: found ?? options[0]! }
  })

interface RollNamesProps {
  columns: PerkColumn[]
  roll: Roll
  /** Perks the search asked for. */
  wanted: number[]
}

/** "Explosive Payload + Firefly" */
export function RollNames({ columns, roll, wanted }: RollNamesProps) {
  const lead = leadOf(picksOf(columns, roll.perks), wanted)
  return lead.length === 0
    ? titleOf(columns, roll.perks)
    : lead.map(({ column, options, isFound, shown }, index) => (
        <span key={column.socket}>
          {index > 0 && <span className="font-normal text-quiet"> + </span>}
          <span className={cx(isFound && 'text-accent-ink')}>{shown.name}</span>
          <More count={options.length - 1} />
        </span>
      ))
}

interface CanHaveProps {
  armory: Armory
  perks: number[]
}

/** For weapons that could have the perks of a search, but no roll asks for them. */
export const CanHave = ({ armory, perks }: CanHaveProps) => (
  <>
    Can have{' '}
    <span className="font-medium text-accent-ink">
      {[...new Set(perks.map((perk) => armory.plug(perk)!.name))].join(', ')}
    </span>
  </>
)

interface FirstRollProps {
  columns: PerkColumn[]
  roll: Roll
  /** Its place among the rolls of the weapon. */
  number: number
  wanted: number[]
}

/** The roll that stands for a weapon in the table: its traits, then the rest. */
export function FirstRoll({ columns, roll, number, wanted }: FirstRollProps) {
  const picks = picksOf(columns, roll.perks)
  const main = leadOf(picks, wanted)
  const others = picks.filter(({ column }) => !main.some((pick) => pick.column === column))
  return (
    <div className="flex min-w-0 items-center gap-3">
      <VerdictThumb verdict={roll.verdict} />
      <RollMark columns={columns} roll={roll} className="@max-3xl:hidden" />
      {main.length > 0 && (
        // As wide as two icons, so that the names of all rows line up.
        <span className="flex w-17.5 shrink-0 gap-1.5 @max-5xl:hidden">
          {main.slice(0, 2).map(({ column, shown }) => (
            <PerkIcon key={column.socket} plug={shown.plug} size="small" {...iconLook(column)} />
          ))}
        </span>
      )}
      <span className="min-w-0 grow">
        <span className="block truncate font-medium text-ink">
          <RollNames columns={columns} roll={roll} wanted={wanted} />
        </span>
        {(others.length > 0 || number > 1) && (
          <span className="block truncate text-note">
            {number > 1 && <b className="mr-2 font-semibold text-ink/85">Roll {number}</b>}
            {others.map(({ column, options }, index) => (
              <span key={column.socket}>
                {index > 0 && ', '}
                {options[0]!.name}
                <More count={options.length - 1} />
              </span>
            ))}
          </span>
        )}
      </span>
      {roll.usage && <UsageBadge usage={roll.usage} />}
    </div>
  )
}

/** How many other perks of the column are fine too. */
const More = ({ count }: { count: number }) =>
  count > 0 && (
    <span className="ml-1 text-note font-normal text-quiet tabular-nums @max-2xl:hidden">
      +{count}
    </span>
  )
