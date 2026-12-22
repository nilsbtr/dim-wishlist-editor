import { useState } from 'react'

import type { Armory, PerkColumn, PerkOption } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { entriesOf, type ExportOptions } from '../../domain/dim/serialize.ts'
import {
  chosenColumns,
  chosenOptions,
  findProblems,
  isChosen,
  movePerk,
  togglePerk,
} from '../../domain/roll.ts'
import { plural } from '../../domain/labels.ts'
import { isForAll } from '../../domain/roll-filter.ts'
import { changesBy, previewStats, type StatChange, type StatPreview } from '../../domain/stats.ts'
import type { Roll } from '../../storage/db.ts'
import { createRoll } from '../../storage/session.ts'
import { dismissNotes, notify } from '../../ui/toaster.tsx'
import { marksOf } from '../drop/marks.ts'
import { isSmallScreen } from '../../ui/screen.ts'
import { useDropTest } from '../drop/use-drop-test.ts'

const NEW = 'new'
/** Set once the player has put perks in order, so nobody has to be told twice. */
const KNOWS_ORDER = 'knows-order'

/** A perk that is only being looked at. */
export interface Trial {
  option: PerkOption
  /** The first choice of its column. */
  instead: PerkOption | undefined
  /** What it does to the stats in the place of that one. */
  changes: StatChange[]
}

/** What small screens have instead of the panels beside and below the perks. */
interface DrawerState {
  open: boolean
  tab: 'rolls' | 'stats'
  /** It was opened to write notes. */
  writing?: boolean
}

interface RollEditorOptions {
  armory: Armory
  weapon: CatalogWeapon
  rolls: Roll[]
  /** The roll to open first. */
  start: Roll | undefined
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
  const { armory, weapon, rolls, start, shared, options, onChange, current } = props
  const [activeId, setActiveId] = useState(start?.id ?? NEW)
  const [hovered, setHovered] = useState<{ socket: number; option: PerkOption }>()
  const [comparedId, setCompared] = useState<string>()
  const [isSorting, setSorting] = useState(false)
  const [isEmptied, setEmptied] = useState(false)
  const [drawer, setDrawer] = useState<DrawerState>({ open: false, tab: 'rolls' })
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
  /** The perk under the pointer instead of the first choice of its column. */
  const lookAt = (): { trial: Trial; stats: StatPreview[] } | undefined => {
    if (!hovered || isChosen(perks, hovered.socket, hovered.option)) return undefined
    const { socket, option } = hovered
    const column = columns.find((other) => other.socket === socket)!
    const [instead] = chosenOptions(column, perks)
    // Compared with one copy: ranges of alternatives have no difference that could be named.
    const firsts = new Map(chosenColumns(perks).map(([key, hashes]) => [key, hashes.slice(0, 1)]))
    const [before, after] = [firsts, new Map(firsts).set(socket, option.hashes.slice(0, 1))].map(
      (chosen) => previewStats(armory.data, armory.data.weapons[weapon.hash]!, chosen.values()),
    ) as [StatPreview[], StatPreview[]]
    const changes = changesBy(before, after)
    const isChanged = ({ name }: StatPreview) => changes.some((change) => change.name === name)
    return {
      trial: { option, instead, changes },
      stats: preview().map((stat, index) =>
        isChanged(stat) ? { ...after[index]!, base: before[index]!.low } : stat,
      ),
    }
  }
  const looked = lookAt()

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
    /** What the open roll makes of the weapon, or the perk that is being looked at. */
    stats: looked?.stats ?? preview(),
    trial: looked?.trial,
    /** The perk under the pointer or the focus, picked or not. */
    hovered,
    /** Another roll that the player looks at beside the open one. */
    compared: rolls.find((roll) => roll.id === comparedId && roll !== active),
    setCompared,
    /** Something is being dragged to another place. */
    isSorting,
    setSorting,
    /** What a perk does to the stats, compared with none in its column. */
    effectsOf: (socket: number, option: PerkOption) =>
      changesBy(preview([socket, []]), preview([socket, option.hashes.slice(0, 1)])),
    setHovered,
    drawer,
    setDrawer,
    update,
    select: setActiveId,
    startNew: () => setActiveId(NEW),
    pick: (socket: number, option: PerkOption) => {
      if (active) {
        const next = togglePerk(perks, socket, option)
        // The note about it, and its way back, are outdated.
        if (isForAll(active)) dismissNotes()
        update(active.id, { perks: next })
        // Large screens say so in the card of the roll.
        if (isForAll({ perks: next }) && isSmallScreen())
          notify(`${nameOf(active)} now marks every copy as ${active.verdict}`, () =>
            onChange(
              current().map((roll) =>
                roll.id === active.id && isForAll(roll) ? { ...roll, perks } : roll,
              ),
            ),
          )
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
    /** The last roll was just deleted. */
    isEmptied,
    removeAll: () => {
      onChange([])
      setActiveId(NEW)
      setEmptied(true)
      notify(`${plural(rolls.length, 'roll')} deleted`, () => {
        // New ones may have been added in the meantime.
        const added = current().filter(({ id }) => !rolls.some((roll) => roll.id === id))
        onChange([...rolls, ...added])
        setActiveId(rolls[0]!.id)
      })
    },
    remove: (roll: Roll) => {
      const index = rolls.indexOf(roll)
      setEmptied(true)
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
