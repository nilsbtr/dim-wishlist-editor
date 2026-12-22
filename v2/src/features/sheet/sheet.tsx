import { Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import type { Armory, PerkOption } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { plural, sharedStatus } from '../../domain/labels.ts'
import {
  chosenColumns,
  countLines,
  describeRoll,
  findHidden,
  isChosen,
  togglePerk,
} from '../../domain/roll.ts'
import { previewStats } from '../../domain/stats.ts'
import type { Roll } from '../../storage/db.ts'
import { createRoll } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { useWidth } from '../../ui/use-width.ts'
import { PerkDetails } from './perk-details.tsx'
import { Pool, StackedPool } from './pool.tsx'
import { RollForm } from './roll-form.tsx'
import { RollRow } from './rolls.tsx'
import { GAP } from './thread-lines.tsx'
import { useRollKeys } from './use-roll-keys.ts'
import { WeaponHeader } from './weapon-header.tsx'

/** Below this width per column the pool stacks its columns. */
const COLUMN = 118
const LEAD = 108
const TAIL = 96

const NEW = 'new'

interface SheetProps {
  armory: Armory
  weapon: CatalogWeapon
  rolls: Roll[]
  /** Perks to point out because they match the search. */
  wanted?: number[]
  /** The key marks changes that belong together, such as typing notes. */
  onChange: (rolls: Roll[], key?: string) => void
  /** Actions below the weapon's name. */
  children?: ReactNode
}

/** A weapon with its rolls above and its perks below, in the same columns. */
export function Sheet({ armory, weapon, rolls, wanted = [], onChange, children }: SheetProps) {
  const [ref, width] = useWidth()
  const [activeId, setActiveId] = useState(rolls[0]?.id ?? NEW)
  const [showUnlikely, setShowUnlikely] = useState(false)
  const [hovered, setHovered] = useState<{ socket: number; option: PerkOption }>()
  /** Threads only draw themselves after a pick, not when another roll comes into view. */
  const [picked, setPicked] = useState(false)

  const active =
    activeId === NEW ? undefined : (rolls.find(({ id }) => id === activeId) ?? rolls[0])
  const perks = active?.perks ?? {}
  const columns = armory.columns(weapon.hash)
  const visible = columns.map((column) => ({
    ...column,
    options: column.options.filter(
      (option) =>
        showUnlikely || option.status !== 'unlikely' || isChosen(perks, column.socket, option),
    ),
  }))
  const unlikely = columns.flatMap(({ options }) => options).filter((o) => o.status === 'unlikely')
  const hidden = findHidden(rolls)
  const wide = width >= LEAD + TAIL + columns.length * COLUMN

  const preview = new Map(chosenColumns(perks))
  if (hovered && !isChosen(perks, hovered.socket, hovered.option))
    preview.set(hovered.socket, hovered.option.hashes)
  const stats = previewStats(armory.data, armory.data.weapons[weapon.hash]!, preview.values())

  const select = (id: string) => {
    setActiveId(id)
    setPicked(false)
  }
  const update = (id: string, changes: Partial<Roll>, key?: string) =>
    onChange(
      rolls.map((roll) => (roll.id === id ? { ...roll, ...changes } : roll)),
      key,
    )
  const pick = (socket: number, option: PerkOption) => {
    setPicked(true)
    if (active) {
      update(active.id, { perks: togglePerk(perks, socket, option) })
      return
    }
    const roll = createRoll({ perks: togglePerk({}, socket, option) })
    onChange([...rolls, roll])
    setActiveId(roll.id)
  }
  const duplicate = (roll: Roll) => {
    const copy = createRoll(roll)
    onChange(rolls.flatMap((other) => (other.id === roll.id ? [other, copy] : [other])))
    select(copy.id)
  }
  const move = (index: number, by: -1 | 1) => {
    const moved = rolls.toSpliced(index, 1)
    moved.splice(index + by, 0, rolls[index]!)
    onChange(moved)
  }

  useRollKeys({
    rolls,
    active,
    onSelect: select,
    onAdd: () => select(NEW),
    onDuplicate: duplicate,
    onDelete: (roll) => onChange(rolls.filter(({ id }) => id !== roll.id)),
  })

  const poolProps = {
    columns: visible,
    perks,
    verdict: active?.verdict ?? ('good' as const),
    wanted,
    animate: picked,
    onPick: pick,
    onHover: (socket: number, option?: PerkOption) =>
      setHovered(option ? { socket, option } : undefined),
  }

  return (
    <article ref={ref} className="flex flex-col gap-6">
      <WeaponHeader armory={armory} weapon={weapon} stats={stats}>
        {children}
      </WeaponHeader>

      {width > 0 && (
        <div
          className={cx(wide && 'grid')}
          style={
            wide
              ? {
                  gridTemplateColumns: `${LEAD}px repeat(${columns.length}, minmax(0, 1fr)) ${TAIL}px`,
                }
              : undefined
          }
        >
          {wide && (
            <div className="sticky top-0 z-10 col-span-full grid grid-cols-subgrid bg-raised py-1.5 text-small text-quiet">
              {visible.map((column, index) => (
                <span
                  key={column.socket}
                  aria-hidden
                  className="min-w-0 pl-6 leading-4"
                  style={{ gridColumn: index + 2 }}
                >
                  <span className="block truncate">{column.label}</span>
                  <span className="block truncate text-note">{sharedStatus(column)}</span>
                </span>
              ))}
            </div>
          )}

          {rolls.length > 0 && (
            <ol
              aria-label="Rolls"
              className={cx(
                'flex flex-col gap-y-0.5',
                wide && 'col-span-full grid! grid-cols-subgrid',
              )}
            >
              {rolls.map((roll, index) => (
                <RollRow
                  key={roll.id}
                  armory={armory}
                  weapon={weapon.hash}
                  columns={columns}
                  roll={roll}
                  number={index + 1}
                  count={rolls.length}
                  active={roll === active}
                  hiddenBy={hidden[index]! + 1}
                  wide={wide}
                  onSelect={() => select(roll.id)}
                  onDuplicate={() => duplicate(roll)}
                  onMove={(by) => move(index, by)}
                  onDelete={() => onChange(rolls.filter(({ id }) => id !== roll.id))}
                >
                  {roll === active && (
                    <RollForm
                      roll={roll}
                      onChange={(changes, key) => update(roll.id, changes, key)}
                    />
                  )}
                </RollRow>
              ))}
            </ol>
          )}

          <div className={cx('flex min-h-11 items-center', wide && 'col-span-full')}>
            {active ? (
              <Button className="text-quiet hover:text-ink" onClick={() => select(NEW)}>
                <Plus size={16} /> Add roll
              </Button>
            ) : (
              <p className={cx(rolls.length > 0 && 'px-3')}>
                {rolls.length > 0
                  ? 'New roll. Pick its first perk below.'
                  : 'No rolls yet. Pick a perk to start one.'}
              </p>
            )}
          </div>

          <div
            data-pool
            className={cx(
              'border-t border-line pt-3',
              wide ? 'col-span-full grid grid-cols-subgrid' : 'flex max-w-xl flex-col',
            )}
          >
            {wide ? <Pool {...poolProps} /> : <StackedPool {...poolProps} />}
          </div>

          <footer
            className={cx('pt-4', wide && 'col-span-full')}
            style={{ paddingLeft: wide ? LEAD + GAP : 0 }}
          >
            {unlikely.length > 0 && (
              <Button
                className="-ml-2.5 text-quiet hover:text-ink"
                aria-expanded={showUnlikely}
                onClick={() => setShowUnlikely(!showUnlikely)}
              >
                {showUnlikely ? 'Hide' : 'Show'} {plural(unlikely.length, 'unlikely perk')}
              </Button>
            )}
            <p aria-live="polite" className="max-w-prose pt-1 text-small text-pretty text-quiet">
              {active
                ? `${describeRoll(armory, weapon.hash, perks)}. Exports ${plural(countLines(perks), 'line')}.`
                : 'Several perks in one column mean that any of them is fine. An empty column means it does not matter.'}
            </p>
          </footer>
        </div>
      )}
      <PerkDetails />
    </article>
  )
}
