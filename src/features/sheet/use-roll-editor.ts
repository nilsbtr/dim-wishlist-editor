import { useKeyHold } from '@tanstack/react-hotkeys'
import { useState } from 'react'

import type { Armory, PerkColumn, PerkOption } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { entriesOf, type ExportOptions } from '../../domain/dim/serialize.ts'
import {
  chosenColumns,
  chosenOptions,
  findProblems,
  movePerk,
  onlyPerk,
  type Perks,
  togglePerk,
} from '../../domain/roll.ts'
import { plural } from '../../domain/labels.ts'
import { type MasterworkChoice, masterworksOf } from '../../domain/masterwork.ts'
import { isForAll } from '../../domain/roll-filter.ts'
import { applySteps } from '../../domain/sharing/changes.ts'
import { changesBy, previewStats, type StatChange } from '../../domain/stats.ts'
import type { Roll } from '../../storage/db.ts'
import { createRoll, type RollsChange } from '../../storage/session.ts'
import { dismissNotes, notify } from '../../ui/toaster.tsx'
import { marksOf } from '../drop/marks.ts'
import { isSmallScreen } from '../../ui/screen.ts'
import { useDropTest } from '../drop/use-drop-test.ts'

const NEW = 'new'
/** Set once the player has put perks in order, so nobody has to be told twice. */
const KNOWS_ORDER = 'knows-order'

/** Whether stats and texts are those of enhanced perks. The same for all weapons. */
const ENHANCED = 'enhanced-perks'

/**
 * The masterworks to count, the last chosen first. The same for all weapons: each takes the first
 * one that it can have.
 */
const MASTERWORKS = 'masterworks'

const readMasterworks = () =>
  (localStorage.getItem(MASTERWORKS) ?? '').split(',').filter(Boolean).map(Number)

/** A perk that is only being looked at, and what a click on it would do. */
export interface Trial {
  option: PerkOption
  /** The first choice of its column. */
  first: PerkOption | undefined
  /** Whether the click takes it instead of everything else in the column, or as one more choice. */
  replaces: boolean
  /** Its place among the choices after that. */
  rank: number
  /** What it does to the stats compared with the first choice. */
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
  /** Without it, nothing here changes a roll. */
  canEdit: boolean
  /** The key marks changes that belong together, such as typing notes. */
  onChange: (change: RollsChange, key?: string) => void
}

/** Everything the board and the roll panel share: which roll is open and how it changes. */
export function useRollEditor(props: RollEditorOptions) {
  const { armory, weapon, rolls, start, shared, options, canEdit, onChange } = props
  const [activeId, setActiveId] = useState(start?.id ?? NEW)
  const [hovered, setHovered] = useState<{ socket: number; option: PerkOption }>()
  const [comparedId, setCompared] = useState<string>()
  const [isSorting, setSorting] = useState(false)
  const [isEmptied, setEmptied] = useState(false)
  const [showsUnlikely, setShowsUnlikely] = useState(false)
  const [prefersEnhanced, setPrefersEnhanced] = useState(
    () => localStorage.getItem(ENHANCED) !== null,
  )
  const [wantedMasterworks, setWantedMasterworks] = useState(readMasterworks)
  const [seenMasterwork, setSeenMasterwork] = useState<number | null>()
  const [drawer, setDrawer] = useState<DrawerState>({ open: false, tab: 'rolls' })
  const [knowsOrder, setKnowsOrder] = useState(() => localStorage.getItem(KNOWS_ORDER) !== null)

  const active =
    activeId === NEW && canEdit
      ? undefined
      : (rolls.find(({ id }) => id === activeId) ?? rolls.at(-1))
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

  /** The perks of this weapon that have an enhanced version. */
  const enhanceable = new Set(
    columns.flatMap(({ options: all }) =>
      all.flatMap((option) => (option.enhanceable ? option.hashes : [])),
    ),
  )
  const canEnhance = enhanceable.size > 0
  const showsEnhanced = prefersEnhanced && canEnhance

  const masterworks = masterworksOf(armory.data, weapon.hash, showsEnhanced)
  const chosenMasterwork = wantedMasterworks.flatMap((key) =>
    masterworks.filter((choice) => choice.key === key),
  )[0]
  const masterwork =
    seenMasterwork === undefined
      ? chosenMasterwork
      : masterworks.find((choice) => choice.key === seenMasterwork)

  const statsOf = (
    chosen: Iterable<number[]>,
    isEnhanced = prefersEnhanced,
    choice: MasterworkChoice | undefined = masterwork,
  ) =>
    previewStats(armory.data, armory.data.weapons[weapon.hash]!, chosen, {
      isEnhanced: (hash) => isEnhanced && enhanceable.has(hash),
      ...(choice && { masterwork: choice.stats }),
    })
  /** With Shift a click takes only that perk. */
  const isShiftHeld = useKeyHold('Shift')
  const lookAt = (): { trial: Trial; next: Perks } | undefined => {
    if (!hovered || !canEdit) return undefined
    const { socket, option } = hovered
    const picked = chosenOptions(
      columns.find((column) => column.socket === socket)!,
      perks,
    )
    const [first] = picked
    const replaces = isShiftHeld && first !== undefined
    // Then a click only takes it away, or changes nothing.
    if (replaces ? picked.length === 1 && first === option : picked.includes(option))
      return undefined
    // Compared with one copy: ranges of alternatives have no difference that could be named.
    const firsts = new Map(chosenColumns(perks).map(([key, hashes]) => [key, hashes.slice(0, 1)]))
    const changed = new Map(firsts).set(socket, option.hashes.slice(0, 1))
    return {
      trial: {
        option,
        first,
        replaces,
        rank: replaces ? 1 : picked.length + 1,
        changes: changesBy(statsOf(firsts.values()), statsOf(changed.values())),
      },
      next: (replaces ? onlyPerk : togglePerk)(perks, socket, option),
    }
  }
  const looked = lookAt()

  /** The rolls are those at the time of the change, which can be newer than those on screen. */
  const change = (id: string, next: (roll: Roll) => Partial<Roll>, key?: string) =>
    onChange((now) => now.map((roll) => (roll.id === id ? { ...roll, ...next(roll) } : roll)), key)
  const update = (id: string, fields: Partial<Roll>, key?: string) => change(id, () => fields, key)

  return {
    armory,
    weapon,
    rolls,
    columns,
    options,
    canEdit,
    /** A copy of the weapon to try the rolls on. */
    test,
    /** Where that copy is on the board. */
    marks,
    /** The open roll, or undefined while a new one waits for its first perk. */
    active,
    perks,
    /** For each roll why DIM never shows it. */
    problems: findProblems(armory, weapon.hash, rolls),
    /** What the open roll makes of the weapon, or would after a click on the perk below. */
    stats: statsOf(chosenColumns(looked?.next ?? perks).map(([, hashes]) => hashes)),
    trial: looked?.trial,
    /** The perk under the pointer or the focus, picked or not. */
    hovered,
    /** Another roll that the player looks at beside the open one. */
    compared: rolls.find((roll) => roll.id === comparedId && roll !== active),
    setCompared,
    /** Whether the board also has perks that most likely never drop. */
    showsUnlikely,
    setShowsUnlikely,
    /** Whether perks count and read like their enhanced versions, where the weapon can have them. */
    showsEnhanced,
    canEnhance,
    toggleEnhanced: () => {
      if (prefersEnhanced) localStorage.removeItem(ENHANCED)
      else localStorage.setItem(ENHANCED, 'yes')
      setPrefersEnhanced(!prefersEnhanced)
    },
    /** The full masterworks this weapon can have, or its catalyst. */
    masterworks,
    chosenMasterwork,
    /** The one that the stats count: the chosen one, or the one that is only being looked at. */
    masterwork,
    /** Shows it in the stats without choosing it. `null` is none, `undefined` ends the look. */
    lookAtMasterwork: setSeenMasterwork,
    chooseMasterwork: (key: number | null) => {
      const others = wantedMasterworks.filter((other) =>
        key === null ? masterworks.every((choice) => choice.key !== other) : other !== key,
      )
      const next = key === null ? others : [key, ...others]
      localStorage.setItem(MASTERWORKS, next.join())
      setWantedMasterworks(next)
    },
    /** What a masterwork changes about the shown numbers, without any perk. */
    masterworkChanges: ({ stats }: MasterworkChoice) => {
      const [before, after] = [[], stats].map((rows) =>
        previewStats(armory.data, armory.data.weapons[weapon.hash]!, [], { masterwork: rows }),
      )
      return changesBy(before!, after!)
    },
    /** Something is being dragged to another place. */
    isSorting,
    setSorting,
    /** What a perk or its enhanced version does to the stats, compared with none in its column. */
    effectsOf: (socket: number, option: PerkOption, isEnhanced: boolean) => {
      const others = new Map(chosenColumns(perks)).set(socket, [])
      const chosen = new Map(others).set(socket, option.hashes.slice(0, 1))
      return changesBy(statsOf(others.values(), isEnhanced), statsOf(chosen.values(), isEnhanced))
    },
    setHovered,
    drawer,
    setDrawer,
    update,
    select: setActiveId,
    startNew: () => setActiveId(NEW),
    /** Adds a perk to the choices of its column or takes it away, or makes it the only one. */
    pick: (socket: number, option: PerkOption, isOnly = false) => {
      if (!canEdit) return
      const choose = isOnly ? onlyPerk : togglePerk
      if (active) {
        const next = choose(perks, socket, option)
        // The note about it, and its way back, are outdated.
        if (isForAll(active)) dismissNotes()
        change(active.id, (roll) => ({ perks: choose(roll.perks, socket, option) }))
        // Large screens say so in the card of the roll.
        if (isForAll({ perks: next }) && isSmallScreen())
          notify(`${nameOf(active)} now marks every copy as ${active.verdict}`, () =>
            change(active.id, (roll) => (isForAll(roll) ? { perks } : {})),
          )
        return
      }
      const roll = createRoll({ perks: choose({}, socket, option) })
      onChange((now) => [...now, roll])
      setActiveId(roll.id)
    },
    knowsOrder,
    reorderPerks: (roll: Roll, column: PerkColumn, from: number, to: number) => {
      const { [column.socket]: order = [] } = movePerk(roll.perks, column, from, to)
      change(roll.id, (now) => ({ perks: { ...now.perks, [column.socket]: order } }))
      localStorage.setItem(KNOWS_ORDER, 'yes')
      setKnowsOrder(true)
    },
    /** Moves a roll to another place among those on screen. */
    move: (roll: Roll, to: number) => {
      const after = rolls.filter((other) => other !== roll)[to - 1]?.id ?? null
      onChange((now) => applySteps(now, [{ do: 'move', id: roll.id, after }]))
    },
    duplicate: (roll: Roll) => {
      const copy = createRoll(roll)
      onChange((now) => now.flatMap((other) => (other.id === roll.id ? [other, copy] : [other])))
      setActiveId(copy.id)
    },
    /** The last roll was just deleted. */
    isEmptied,
    removeAll: () => {
      onChange(() => [])
      setActiveId(NEW)
      setEmptied(true)
      notify(`${plural(rolls.length, 'roll')} deleted`, () => {
        // New ones may have been added in the meantime.
        onChange((now) => [
          ...rolls,
          ...now.filter(({ id }) => !rolls.some((roll) => roll.id === id)),
        ])
        setActiveId(rolls[0]!.id)
      })
    },
    remove: (roll: Roll) => {
      const index = rolls.indexOf(roll)
      setEmptied(true)
      onChange((now) => now.filter(({ id }) => id !== roll.id))
      if (roll === active) setActiveId((rolls[index + 1] ?? rolls[index - 1])?.id ?? NEW)
      notify(`Roll ${index + 1} deleted`, () => {
        // It can already be back, for example from another tab.
        onChange((now) =>
          now.some(({ id }) => id === roll.id) ? now : now.toSpliced(index, 0, roll),
        )
        setActiveId(roll.id)
      })
    },
  }
}

export type RollEditor = ReturnType<typeof useRollEditor>
