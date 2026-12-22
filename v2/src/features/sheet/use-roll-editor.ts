import { useState } from 'react'

import type { Armory, PerkColumn, PerkOption } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { entriesOf, type ExportOptions } from '../../domain/dim/serialize.ts'
import { chosenColumns, findProblems, isChosen, movePerk, togglePerk } from '../../domain/roll.ts'
import { changesBy, previewStats } from '../../domain/stats.ts'
import type { Roll } from '../../storage/db.ts'
import { createRoll } from '../../storage/session.ts'
import { notify } from '../../ui/toaster.tsx'
import { marksOf } from '../drop/marks.ts'
import { useDropTest } from '../drop/use-drop-test.ts'

const NEW = 'new'
/** Set once the player has put perks in order, so nobody has to be told twice. */
const KNOWS_ORDER = 'knows-order'

interface RollEditorOptions {
  armory: Armory
  weapon: CatalogWeapon
  rolls: Roll[]
  /** Rolls of duplicates that DIM gets for this weapon too. */
  shared: Roll[]
  /** How the wishlist is exported. */
  options: ExportOptions
  /** The key marks changes that belong together, such as typing notes. */
  onChange: (rolls: Roll[], key?: string) => void
  /** The rolls at the time of the call, for actions that can come later. */
  current: () => Roll[]
}

function moveItem<T>(items: T[], from: number, to: number) {
  const moved = items.toSpliced(from, 1)
  moved.splice(to, 0, items[from]!)
  return moved
}

/** Everything the board and the roll panel share: which roll is open and how it changes. */
export function useRollEditor(props: RollEditorOptions) {
  const { armory, weapon, rolls, shared, options, onChange, current } = props
  const [activeId, setActiveId] = useState(rolls[0]?.id ?? NEW)
  const [hovered, setHovered] = useState<{ socket: number; option: PerkOption }>()
  const [knowsOrder, setKnowsOrder] = useState(() => localStorage.getItem(KNOWS_ORDER) !== null)

  const active =
    activeId === NEW ? undefined : (rolls.find(({ id }) => id === activeId) ?? rolls.at(-1))
  const perks = active?.perks ?? {}
  const columns = armory.columns(weapon.hash)

  const test = useDropTest(columns, entriesOf(armory, weapon.hash, [...rolls, ...shared], options))

  /** How a roll is called on this page. */
  const nameOf = (roll: Roll) =>
    rolls.includes(roll) ? `Roll ${rolls.indexOf(roll) + 1}` : 'Duplicate'
  const marks = marksOf(columns, test, ({ roll }) => ({
    name: nameOf(roll),
    verdict: roll.verdict,
  }))

  const preview = (change?: [socket: number, hashes: number[]]) => {
    const chosen = new Map(chosenColumns(perks))
    if (change) chosen.set(...change)
    return previewStats(armory.data, armory.data.weapons[weapon.hash]!, chosen.values())
  }
  const tried = hovered && !isChosen(perks, hovered.socket, hovered.option) ? hovered : undefined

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
    options,
    /** A copy of the weapon to try the rolls on. */
    test,
    /** Where that copy is on the board. */
    marks,
    /** The open roll, or undefined while a new one waits for its first perk. */
    active,
    perks,
    /** For each roll why DIM never shows it. */
    problems: findProblems(armory, weapon.hash, rolls),
    /** With the perk under the pointer instead of the chosen ones in its column. */
    stats: preview(tried && [tried.socket, tried.option.hashes]),
    /** The perk that is only being looked at. */
    tried: tried?.option,
    /** What a perk does to the stats, compared with none in its column. */
    effectsOf: (socket: number, option: PerkOption) =>
      changesBy(preview([socket, []]), preview([socket, option.hashes.slice(0, 1)])),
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
    knowsOrder,
    reorderPerks: (roll: Roll, column: PerkColumn, from: number, to: number) => {
      update(roll.id, { perks: movePerk(roll.perks, column, from, to) })
      localStorage.setItem(KNOWS_ORDER, 'yes')
      setKnowsOrder(true)
    },
    move: (from: number, to: number) => onChange(moveItem(rolls, from, to)),
    duplicate: (roll: Roll) => {
      const copy = createRoll(roll)
      onChange(rolls.flatMap((other) => (other.id === roll.id ? [other, copy] : [other])))
      setActiveId(copy.id)
    },
    remove: (roll: Roll) => {
      const index = rolls.indexOf(roll)
      onChange(rolls.toSpliced(index, 1))
      if (roll === active) setActiveId((rolls[index + 1] ?? rolls[index - 1])?.id ?? NEW)
      notify(`Roll ${index + 1} deleted`, () => {
        // It can already be back, for example from another tab.
        if (!current().some(({ id }) => id === roll.id))
          onChange(current().toSpliced(index, 0, roll))
        setActiveId(roll.id)
      })
    },
  }
}

export type RollEditor = ReturnType<typeof useRollEditor>
