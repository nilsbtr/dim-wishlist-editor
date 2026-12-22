import { Link } from '@tanstack/react-router'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useRef } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { plural, shortReleaseName } from '../../domain/labels.ts'
import type { WeaponHit } from '../../domain/search.ts'
import type { Sheets } from '../../storage/session.ts'
import { AmmoBadge, ElementBadge, TagIcons } from '../../ui/badge.tsx'
import { cx } from '../../ui/classes.ts'
import { ElementIcon, WeaponIcon } from '../../ui/game-icon.tsx'
import type { SortKey } from './order.ts'

const ROW = 64

/** Columns leave in the order of their importance when the table gets narrow. */
const GRID =
  'grid grid-cols-[minmax(0,1fr)_4rem] items-center gap-x-4 px-4 ' +
  '@2xl:grid-cols-[minmax(0,1fr)_7rem_9rem_4rem] ' +
  '@4xl:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_9.5rem_10.5rem_4rem] ' +
  '@6xl:grid-cols-[minmax(0,1fr)_6rem_7rem_7rem_4.5rem_10.5rem_11rem_4rem]'
const [WIDE, WIDER, WIDEST] = ['@max-2xl:hidden', '@max-4xl:hidden', '@max-6xl:hidden']

const COLUMNS: [key: SortKey, label: string, className?: string][] = [
  ['name', 'Weapon'],
  ['rarity', 'Rarity', WIDEST],
  ['element', 'Element', WIDE],
  ['ammo', 'Ammo', WIDER],
  ['slot', 'Slot', WIDEST],
  ['frame', 'Frame', WIDER],
  ['release', 'Release', WIDE],
  ['rolls', 'Rolls', 'justify-end'],
]

/** Where the player was in each view, so coming back from a weapon continues there. */
const positions = new Map<string, number>()

export interface Sorting {
  key: SortKey | undefined
  reversed: boolean
}

interface WeaponTableProps {
  armory: Armory
  listId: string
  hits: WeaponHit[]
  sheets: Sheets
  sorting: Sorting
  onSort: (sorting: Sorting) => void
  /** Names the current search and filters. */
  view: string
}

/** Every weapon that matches. Only the rows on screen are rendered. */
export function WeaponTable(props: WeaponTableProps) {
  'use no memo' // The virtualizer changes in place, which the React Compiler cannot see.
  const { armory, listId, hits, sheets, sorting, onSort, view } = props
  const scroller = useRef<HTMLDivElement>(null)
  // oxlint-disable-next-line react/incompatible-library -- see above
  const rows = useVirtualizer({
    count: hits.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    overscan: 8,
    initialOffset: () => positions.get(view) ?? 0,
  })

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
          GRID,
          'sticky top-0 z-10 h-11 border-b bg-card text-note font-medium text-quiet',
        )}
      >
        {COLUMNS.map(([key, label, className]) => (
          <SortHeader
            key={key}
            column={key}
            sorting={sorting}
            onSort={onSort}
            {...(className && { className })}
          >
            {label}
          </SortHeader>
        ))}
      </div>
      <div role="rowgroup" className="relative" style={{ height: rows.getTotalSize() }}>
        {rows.getVirtualItems().map(({ index, start }) => {
          const { weapon, perks } = hits[index]!
          const { hash, name, type, rarity, element, ammo, slot, frame, release } = weapon
          const count = sheets.get(hash)?.length ?? 0
          return (
            <div
              key={hash}
              role="row"
              aria-rowindex={index + 2}
              style={{ top: start, height: ROW }}
              className={cx(
                GRID,
                'group absolute inset-x-0 border-b border-line/45 text-small text-quiet transition-colors hover:bg-accent/7',
                index % 2 === 1 && 'bg-ink/2',
              )}
            >
              <div role="cell" className="flex min-w-0 items-center gap-3.5">
                <WeaponIcon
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
                      data-index={index}
                      onKeyDown={moveFocus}
                      className="truncate font-medium text-ink outline-none transition-colors group-hover:text-accent-ink after:absolute after:inset-0 after:-outline-offset-2 focus-visible:after:outline-2 focus-visible:after:outline-accent-ink"
                    >
                      {name}
                    </Link>
                    <span className="relative flex items-center gap-1.5">
                      <TagIcons tags={weapon.tags} size={14} />
                    </span>
                  </span>
                  <Subtitle armory={armory} weapon={weapon} perks={perks}>
                    {element && <ElementIcon element={element} className="size-3.5 @2xl:hidden" />}
                    {type}
                  </Subtitle>
                </span>
              </div>
              <div role="cell" data-tone={rarity} className={cx('font-medium text-tone', WIDEST)}>
                {rarity}
              </div>
              <div role="cell" className={WIDE}>
                {element && <ElementBadge element={element} />}
              </div>
              <div role="cell" className={WIDER}>
                <AmmoBadge ammo={ammo} />
              </div>
              <div role="cell" className={WIDEST}>
                {slot}
              </div>
              <div role="cell" className={cx('truncate', WIDER)}>
                {frame}
              </div>
              <div role="cell" className={cx('truncate', WIDE)}>
                {shortReleaseName(release)}
              </div>
              <div role="cell" className="flex justify-end">
                {count > 0 && (
                  <span
                    title={plural(count, 'roll')}
                    className="grid h-6 min-w-6 place-items-center rounded-full bg-accent px-2 text-note font-semibold text-on-accent tabular-nums"
                  >
                    {count}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

interface SubtitleProps {
  armory: Armory
  weapon: CatalogWeapon
  perks: number[]
  children: ReactNode
}

/** The type, and the perks that matched the search or the one that tells look-alikes apart. */
function Subtitle({ armory, weapon, perks, children }: SubtitleProps) {
  const matched = [...new Set(perks.map((perk) => armory.plug(perk)!.name))].join(', ')
  const detail = matched || armory.distinction(weapon.hash)
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-note">
      <span className="flex shrink-0 items-center gap-1.5">{children}</span>
      {detail && (
        <span className={cx('truncate', matched && 'font-medium text-accent-ink')}>{detail}</span>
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
          'group/sort -mx-1.5 flex h-8 items-center gap-1 rounded-md px-1.5 transition-colors hover:text-ink',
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
