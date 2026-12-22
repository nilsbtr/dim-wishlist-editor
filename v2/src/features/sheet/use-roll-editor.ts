import { useState } from 'react'

import type { Armory, PerkColumn, PerkOption } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { chosenColumns, findHidden, isChosen, movePerk, togglePerk } from '../../domain/roll.ts'
import { previewStats } from '../../domain/stats.ts'
import type { Roll } from '../../storage/db.ts'
import { createRoll } from '../../storage/session.ts'

const NEW = 'new'

interface RollEditorOptions {
  armory: Armory
  weapon: CatalogWeapon
  rolls: Roll[]
  /** The key marks changes that belong together, such as typing notes. */
  onChange: (rolls: Roll[], key?: string) => void
}

function moveItem<T>(items: T[], from: number, to: number) {
  const moved = items.toSpliced(from, 1)
  moved.splice(to, 0, items[from]!)
  return moved
}

/** Everything the board and the roll panel share: which roll is open and how it changes. */
export function useRollEditor({ armory, weapon, rolls, onChange }: RollEditorOptions) {
  const [activeId, setActiveId] = useState(rolls[0]?.id ?? NEW)
  const [hovered, setHovered] = useState<{ socket: number; option: PerkOption }>()

  const active =
    activeId === NEW ? undefined : (rolls.find(({ id }) => id === activeId) ?? rolls[0])
  const perks = active?.perks ?? {}
  const columns = armory.columns(weapon.hash)

  const preview = new Map(chosenColumns(perks))
  if (hovered && !isChosen(perks, hovered.socket, hovered.option))
    preview.set(hovered.socket, hovered.option.hashes)

  const update = (id: string, changes: Partial<Roll>, key?: string) =>
    onChange(
      rolls.map((roll) => (roll.id === id ? { ...roll, ...changes } : roll)),
      key,
    )

  return {
    armory,
    weapon,
    rolls,
    columns,
    /** The open roll, or undefined while a new one waits for its first perk. */
    active,
    perks,
    hidden: findHidden(rolls),
    stats: previewStats(armory.data, armory.data.weapons[weapon.hash]!, preview.values()),
    setHovered,
    update,
    select: setActiveId,
    startNew: () => setActiveId(NEW),
    pick: (socket: number, option: PerkOption) => {
      if (active) {
        update(active.id, { perks: togglePerk(perks, socket, option) })
        return
      }
      const roll = createRoll({ perks: togglePerk({}, socket, option) })
      onChange([...rolls, roll])
      setActiveId(roll.id)
    },
    reorderPerks: (roll: Roll, column: PerkColumn, from: number, to: number) =>
      update(roll.id, { perks: movePerk(roll.perks, column, from, to) }),
    move: (from: number, to: number) => onChange(moveItem(rolls, from, to)),
    duplicate: (roll: Roll) => {
      const copy = createRoll(roll)
      onChange(rolls.flatMap((other) => (other.id === roll.id ? [other, copy] : [other])))
      setActiveId(copy.id)
    },
    remove: (roll: Roll) => onChange(rolls.filter(({ id }) => id !== roll.id)),
  }
}

export type RollEditor = ReturnType<typeof useRollEditor>
