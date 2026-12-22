import { Link } from '@tanstack/react-router'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, ChevronsUpDown, TriangleAlert } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useEffect, useRef } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { plural, shortReleaseName } from '../../domain/labels.ts'
import { findProblems } from '../../domain/roll.ts'
import { hasPicked, rollFor, type RollKind } from '../../domain/roll-filter.ts'
import type { WeaponHit } from '../../domain/search.ts'
import type { Roll } from '../../storage/db.ts'
import type { Sheets } from '../../storage/session.ts'
import { AmmoBadge, Count, ElementBadge, TagIcons, VerdictThumb } from '../../ui/badge.tsx'
import { cx } from '../../ui/classes.ts'
import { ElementIcon, WeaponIcon } from '../../ui/game-icon.tsx'
import { Hint } from '../../ui/hint.tsx'
import { CanHave, FirstRoll, RollNames } from './first-roll.tsx'
import type { SortKey } from './order.ts'
import type { Sorting } from './results.ts'

const ROW = 64

interface Column {
  label: string
  /** Missing if there is no useful order. */
  sort?: SortKey
  /** On which widths it is there. */
  className?: string
  cell: (row: Row) => ReactNode
}

interface Row extends WeaponHit {
  armory: Armory
  rolls: Roll[]
  /** The one that stands for the weapon. Missing while the whole game is on screen. */
  shown: Roll | undefined
}

const [WIDE, WIDER, WIDEST] = ['@max-2xl:hidden', '@max-4xl:hidden', '@max-6xl:hidden']

const ELEMENT: Column = {
  label: 'Element',
  sort: 'element',
  cell: ({ weapon: { element } }) => element && <ElementBadge element={element} />,
}
const AMMO: Column = {
  label: 'Ammo',
  sort: 'ammo',
  className: WIDER,
  cell: ({ weapon }) => <AmmoBadge ammo={weapon.ammo} />,
}
const NAME: Omit<Column, 'cell'> = { label: 'Weapon', sort: 'name' }
const ROLLS: Column = {
  label: 'Rolls',
  sort: 'rolls',
  className: 'justify-end',
  cell: ({ armory, weapon, rolls }) => {
    if (rolls.length === 0) return null
    const ignored = findProblems(armory, weapon.hash, rolls).filter(Boolean).length
    const warning = ignored > 0 && `${plural(ignored, 'roll')} never shown in DIM`
    return (
      <span className="flex items-center gap-1.5">
        {warning && (
          <Hint text={warning} side="top">
            <span className="relative text-warn">
              <TriangleAlert size={15} aria-hidden />
              <span className="sr-only">{warning}</span>
            </span>
          </Hint>
        )}
        <Count title={plural(rolls.length, 'roll')}>{rolls.length}</Count>
      </span>
    )
  },
}

/** What a weapon is. Columns leave in the order of their importance when the table gets narrow. */
const ALL_COLUMNS: Column[] = [
  {
    label: 'Rarity',
    sort: 'rarity',
    className: WIDEST,
    cell: ({ weapon: { rarity } }) => (
      <span data-tone={rarity} className="font-medium text-tone">
        {rarity}
      </span>
    ),
  },
  { ...ELEMENT, className: WIDE },
  AMMO,
  { label: 'Slot', sort: 'slot', className: WIDEST, cell: ({ weapon }) => weapon.slot },
  { label: 'Frame', sort: 'frame', className: WIDER, cell: ({ weapon }) => weapon.frame },
  {
    label: 'Release',
    sort: 'release',
    className: WIDE,
    cell: ({ weapon }) => shortReleaseName(weapon.release),
  },
  ROLLS,
]
const ALL_GRID =
  'grid-cols-[minmax(0,1fr)_4rem] ' +
  '@2xl:grid-cols-[minmax(0,1fr)_7rem_11rem_4rem] ' +
  '@4xl:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_9.5rem_10.5rem_4rem] ' +
  '@6xl:grid-cols-[minmax(0,1fr)_6rem_7rem_7rem_4.5rem_10.5rem_11rem_4rem]'

/** What the wishlist wants from a weapon. `label` names the roll that stands for it. */
const ownColumns = (label: string): Column[] => [
  { ...ELEMENT, className: WIDER },
  { ...AMMO, className: '@max-5xl:hidden' },
  {
    label,
    className: WIDE,
    cell: ({ armory, weapon, rolls, shown, perks, asked }) =>
      shown &&
      (asked.length === 0 || hasPicked(shown, asked) ? (
        <FirstRoll
          columns={armory.columns(weapon.hash)}
          roll={shown}
          number={rolls.indexOf(shown) + 1}
          wanted={perks}
        />
      ) : (
        <span className="block truncate">
          <CanHave armory={armory} perks={perks} />
        </span>
      )),
  },
  ROLLS,
]
const OWN_COLUMNS = ownColumns('First roll')
const FILTERED_COLUMNS = ownColumns('First roll that fits')
const SEARCHED_COLUMNS = ownColumns('Roll with these perks')
const OWN_GRID =
  'grid-cols-[minmax(0,1fr)_4rem] ' +
  '@2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_4rem] ' +
  '@4xl:grid-cols-[minmax(0,1fr)_6rem_minmax(0,1.7fr)_4rem] ' +
  '@5xl:grid-cols-[minmax(0,1fr)_6rem_6.5rem_minmax(0,1.7fr)_4rem]'

/** Where the player was in each view, so coming back from a weapon continues there. */
const positions = new Map<string, number>()
/** The weapon whose page was open last. It may be far away from where the player left. */
let lastOpen: number | undefined
export function comeBackTo(weapon: number) {
  lastOpen = weapon
}

/** Where a view starts: as it was left, but with the last weapon on screen. */
function startOf(view: string, hits: WeaponHit[]) {
  const saved = positions.get(view) ?? 0
  const top = hits.findIndex(({ weapon }) => weapon.hash === lastOpen) * ROW
  const isInView = top >= saved && top < saved + window.innerHeight - 4 * ROW
  return top < 0 || isInView ? saved : Math.max(top - 3 * ROW, 0)
}

interface WeaponTableProps {
  armory: Armory
  listId: string
  hits: WeaponHit[]
  sheets: Sheets
  sorting: Sorting
  onSort: (sorting: Sorting) => void
  /** Only weapons of the wishlist, with what it wants from them. */
  isOwn: boolean
  /** The rolls the player is looking for. */
  kinds: RollKind[]
  /** Without a search the newest weapons come first, and those of a wishlist by name. */
  isSearching: boolean
  /** Names the current search and filters. */
  view: string
}

/** Every weapon that matches. Only the rows on screen are rendered. */
export function WeaponTable(props: WeaponTableProps) {
  'use no memo' // The virtualizer changes in place, which the React Compiler cannot see.
  const { armory, listId, hits, sheets, sorting, onSort, isOwn, kinds, isSearching, view } = props
  const asksForPerks = hits.some(({ asked }) => asked.length > 0)
  const fittingView = kinds.length > 0 ? FILTERED_COLUMNS : OWN_COLUMNS
  const ownView = asksForPerks ? SEARCHED_COLUMNS : fittingView
  const columns = isOwn ? ownView : ALL_COLUMNS
  const grid = cx('grid items-center gap-x-4 px-4', isOwn ? OWN_GRID : ALL_GRID)
  const usual: SortKey = isOwn ? 'name' : 'release'
  const shownSorting: Sorting =
    sorting.key || isSearching ? sorting : { key: usual, reversed: false }
  const scroller = useRef<HTMLDivElement>(null)
  // oxlint-disable-next-line react/incompatible-library -- see above
  const rows = useVirtualizer({
    count: hits.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    overscan: 8,
    initialOffset: () => startOf(view, hits),
  })
  useEffect(() => {
    // Another search starts at the top.
    lastOpen = undefined
  }, [])

  const moveFocus = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = Number(event.currentTarget.dataset.index) + step
    if (next < 0 || next >= hits.length) return
    rows.scrollToIndex(next)
    requestAnimationFrame(() =>
      scroller.current?.querySelector<HTMLElement>(`[data-index="${next}"]`)?.focus(),
    )
  }

  return (
    <div
      ref={scroller}
      role="table"
      aria-label="Weapons"
      aria-rowcount={hits.length + 1}
      onScroll={({ currentTarget }) => positions.set(view, currentTarget.scrollTop)}
      className="panel @container relative min-h-0 overflow-y-auto"
    >
      <div
        role="row"
        className={cx(
          grid,
          'sticky top-0 z-10 h-11 border-b bg-card text-note font-medium text-quiet',
        )}
      >
        {[NAME, ...columns].map(({ label, sort, className }) =>
          sort ? (
            <SortHeader
              key={label}
              column={sort}
              sorting={shownSorting}
              onSort={onSort}
              {...(className && { className })}
            >
              {label}
            </SortHeader>
          ) : (
            <div key={label} role="columnheader" className={className}>
              {label}
            </div>
          ),
        )}
      </div>
      <div role="rowgroup" className="relative" style={{ height: rows.getTotalSize() }}>
        {rows.getVirtualItems().map(({ index, start }) => {
          const { weapon, perks, asked } = hits[index]!
          const { hash, name, type, rarity, element } = weapon
          const rolls = sheets.get(hash) ?? []
          const shown = isOwn ? rollFor(armory, hash, rolls, kinds, asked) : undefined
          return (
            <div
              key={hash}
              role="row"
              aria-rowindex={index + 2}
              style={{ top: start, height: ROW }}
              className={cx(
                grid,
                'group absolute inset-x-0 border-b border-line/45 text-small text-quiet transition-colors hover:bg-accent/7',
                index % 2 === 1 && 'bg-ink/2',
              )}
            >
              <div role="cell" className="flex min-w-0 items-center gap-3.5">
                <WeaponIcon
                  data-icon
                  icon={weapon.icon}
                  watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
                  rarity={rarity}
                  className="size-11"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <Link
                      to="/lists/$listId/weapons/$weapon"
                      params={{ listId, weapon: hash }}
                      search={(search) => search}
                      viewTransition
                      onClick={(event) => nameIcon(event.currentTarget)}
                      data-index={index}
                      onKeyDown={moveFocus}
                      className="truncate font-medium text-ink outline-none transition-colors group-hover:text-accent-ink after:absolute after:inset-0 after:-outline-offset-2 focus-visible:after:outline-2 focus-visible:after:outline-ink"
                    >
                      {name}
                    </Link>
                    <span className="relative flex items-center gap-1.5">
                      <TagIcons tags={weapon.tags} size={14} />
                    </span>
                  </span>
                  <Subtitle
                    armory={armory}
                    weapon={weapon}
                    perks={perks}
                    roll={shown}
                    isPicked={shown !== undefined && hasPicked(shown, asked)}
                  >
                    {element && <ElementIcon element={element} className="size-3.5 @2xl:hidden" />}
                    <span className={cx('shrink-0', armory.distinction(hash) && '@max-2xl:hidden')}>
                      {type}
                    </span>
                  </Subtitle>
                </span>
              </div>
              {columns.map(({ label, className, cell }) => (
                <div
                  key={label}
                  role="cell"
                  className={cx(
                    'min-w-0 truncate',
                    className?.includes('justify') && 'flex',
                    className,
                  )}
                >
                  {cell({ armory, weapon, perks, asked, rolls, shown })}
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Its icon travels to the top of the weapon's page, see `theme.css`. */
function nameIcon(link: HTMLElement) {
  const icon = link.closest('[role="row"]')?.querySelector<HTMLElement>('[data-icon]')
  icon?.style.setProperty('view-transition-name', 'weapon')
}

interface SubtitleProps {
  armory: Armory
  weapon: CatalogWeapon
  perks: number[]
  /** Has its own column where there is room for it. */
  roll: Roll | undefined
  /** That roll has the perks. */
  isPicked: boolean
  children: ReactNode
}

/** The type, what tells look-alikes apart, and the perks that matched the search. */
function Subtitle({ armory, weapon, perks, roll, isPicked, children }: SubtitleProps) {
  const distinction = armory.distinction(weapon.hash)
  const hasTwin = armory.versionsOf(weapon.hash).some(({ name }) => name === weapon.name)
  const matched = [...new Set(perks.map((perk) => armory.plug(perk)!.name))].join(', ')
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-note">
      <span className={cx('flex min-w-0 items-center gap-1.5', roll && '@max-2xl:hidden')}>
        {children}
        {distinction && <span className="truncate">{distinction}</span>}
        {/* Has its own column where there is room for it. */}
        {!distinction && hasTwin && !roll && (
          <span className="truncate @2xl:hidden">{shortReleaseName(weapon.release)}</span>
        )}
        {/* In a wishlist the column with the rolls says it. */}
        {matched && !roll && (
          <span
            className={cx(
              'truncate font-medium text-accent-ink',
              // Every result has these perks, only one has the other.
              (distinction || hasTwin) && '@max-2xl:hidden',
            )}
          >
            {matched}
          </span>
        )}
      </span>
      {roll && (
        <span className="flex min-w-0 items-center gap-1.5 @2xl:hidden">
          {matched && !isPicked ? (
            <span className="truncate">
              <CanHave armory={armory} perks={perks} />
            </span>
          ) : (
            <>
              <VerdictThumb verdict={roll.verdict} size={14} />
              <span className="truncate">
                <RollNames columns={armory.columns(weapon.hash)} roll={roll} wanted={perks} />
              </span>
            </>
          )}
        </span>
      )}
    </span>
  )
}

interface SortHeaderProps {
  column: SortKey
  sorting: Sorting
  onSort: (sorting: Sorting) => void
  className?: string
  children: string
}

/** Sorts by a column, then the other way round, then not at all. */
function SortHeader({ column, sorting, onSort, className, children }: SortHeaderProps) {
  const active = sorting.key === column
  // The newest release and the most rolls come first, so their first arrow points down.
  const falls = (column === 'release' || column === 'rolls') !== sorting.reversed
  const Icon = active ? (falls ? ArrowDown : ArrowUp) : ChevronsUpDown
  const next = {
    key: active && sorting.reversed ? undefined : column,
    reversed: active && !sorting.reversed,
  }
  return (
    <div
      role="columnheader"
      aria-sort={active ? (falls ? 'descending' : 'ascending') : 'none'}
      className={cx('flex', className)}
    >
      <button
        type="button"
        onClick={() => onSort(next)}
        className={cx(
          'group/sort -mx-1.5 flex h-8 items-center gap-1 rounded-md px-1.5 transition-colors hover:text-ink pointer-coarse:h-11',
          active && 'text-accent-ink hover:text-accent-ink',
        )}
      >
        {children}
        <Icon
          size={14}
          aria-hidden
          className={cx(!active && 'opacity-45 group-hover/sort:opacity-100')}
        />
      </button>
    </div>
  )
}
