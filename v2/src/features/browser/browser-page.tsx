import { useHotkey } from '@tanstack/react-hotkeys'
import { useNavigate } from '@tanstack/react-router'
import { Pencil, Search, SearchX, Target, X } from 'lucide-react'
import { useDeferredValue, useRef, useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import type { WeaponSearch } from '../../domain/search.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { fieldClass } from '../../ui/popup.ts'
import { Emblem, EmptyState, Kbd } from '../../ui/surfaces.tsx'
import { DetailsDialog } from '../lists/details-dialog.tsx'
import { Breadcrumbs } from '../shell/breadcrumbs.tsx'
import { ListActions, SaveWarning } from '../shell/list-actions.tsx'
import { FilterDrawer, Filters } from './filters.tsx'
import { sortHits } from './order.ts'
import { type BrowserSearch, filtersOf, toSearch } from './search-params.ts'
import { WeaponTable } from './weapon-table.tsx'

const EXAMPLES = ['Outlaw + Kill Clip', 'Void hand cannon', 'Fatebringer']

interface BrowserPageProps {
  armory: Armory
  search: WeaponSearch
  session: ListSession
  params: BrowserSearch
}

/** One wishlist: every weapon of the game to choose from, or only those that have rolls. */
export function BrowserPage({ armory, search, session, params }: BrowserPageProps) {
  const { list, sheets } = useSyncExternalStore(session.subscribe, session.getState)
  const navigate = useNavigate({ from: '/lists/$listId' })
  const field = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState(false)
  const update = (changes: Partial<BrowserSearch>) =>
    void navigate({
      to: '.',
      search: (previous) => ({ ...previous, ...changes }),
      replace: true,
      resetScroll: false,
    })
  // The address follows a moment later, so the field has its own state.
  const [query, setText] = useState(params.q ?? '')
  const setQuery = (text: string) => {
    setText(text)
    update({ q: text || undefined })
  }
  useHotkey('/', () => field.current?.focus(), { ignoreInputs: true })
  useHotkey('Mod+K', () => field.current?.focus())

  const wanted = useDeferredValue(query)
  const filters = filtersOf(params)
  const { sort, reversed = false, mine = false } = params
  const found = search.find(wanted, { filters })
  const inList = mine ? found.filter(({ weapon }) => sheets.has(weapon.hash)) : found
  const hits = sort ? sortHits(inList, sort, reversed, sheets) : inList
  const view = JSON.stringify([list.id, wanted, filters, mine, sort, reversed])
  const isFiltered = query !== '' || Object.keys(filters).length > 0
  const open = (weapon: number) =>
    void navigate({
      to: '/lists/$listId/weapons/$weapon',
      params: { weapon },
      search: { ...params, q: query || undefined },
    })

  const filterProps = {
    armory,
    filters,
    onChange: (next: typeof filters) => update(toSearch(next)),
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem-1px)] flex-col">
      <SaveWarning session={session} />
      <div className="border-b border-line/60 bg-linear-90 from-ink/3 to-transparent px-6 py-4 max-sm:px-4 max-sm:py-3">
        <div className="mx-auto flex max-w-468 items-center justify-between gap-6 max-sm:items-end max-sm:gap-3">
          <div className="min-w-0">
            <Breadcrumbs>{list.name}</Breadcrumbs>
            <div className="mt-2 flex items-center gap-3.5 max-sm:mt-1">
              <Emblem icon={Target} className="size-11! max-sm:hidden" />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <h1 className="truncate text-title font-bold tracking-tight">{list.name}</h1>
                  <Button
                    look="icon"
                    className="h-8!"
                    aria-label="Edit details"
                    title="Edit details"
                    onClick={() => setEditing(true)}
                  >
                    <Pencil size={15} />
                  </Button>
                </div>
                <p className="truncate text-small text-quiet max-sm:hidden">
                  {list.description || 'Pick a weapon to choose the perks you want on it.'}
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <dl className="flex gap-6 max-md:hidden">
              <Figure label={list.weapons === 1 ? 'weapon' : 'weapons'} value={list.weapons} />
              <Figure label={list.rolls === 1 ? 'roll' : 'rolls'} value={list.rolls} />
            </dl>
            <ListActions armory={armory} session={session} />
          </div>
        </div>
      </div>

      <div className="mx-auto flex min-h-0 w-full max-w-480 grow">
        <aside
          aria-label="Filters"
          className="w-80 shrink-0 overflow-y-auto border-r border-line/60 py-5 pr-4 pl-6 max-lg:hidden"
        >
          <Filters {...filterProps} />
        </aside>
        <main className="flex min-w-0 grow flex-col gap-4 p-6 pt-5 max-sm:p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full max-w-md max-sm:max-w-none">
              <Search
                size={17}
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-quiet"
              />
              <input
                ref={field}
                type="search"
                aria-label="Search weapons or perks"
                placeholder="Search weapons or perks"
                value={query}
                onChange={({ target }) => setQuery(target.value)}
                onKeyDown={({ key }) => {
                  if (key === 'Enter' && hits[0]) open(hits[0].weapon.hash)
                }}
                className={cx(
                  fieldClass,
                  'peer h-10 pr-10 pl-9.5 [&::-webkit-search-cancel-button]:hidden',
                )}
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-md text-quiet hover:text-ink"
                >
                  <X size={16} />
                </button>
              ) : (
                <Kbd className="absolute top-1/2 right-3 -translate-y-1/2 peer-focus:hidden max-lg:hidden">
                  /
                </Kbd>
              )}
            </div>
            <FilterDrawer {...filterProps} />
            <div role="group" aria-label="Show" className="flex rounded-md border bg-ink/4 p-0.75">
              {[false, true].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={mine === value}
                  onClick={() => update({ mine: value || undefined })}
                  className="flex h-8 items-center gap-2 rounded-[0.3rem] px-3 text-small font-medium text-quiet transition-colors hover:text-ink aria-pressed:bg-accent/16 aria-pressed:text-accent-ink"
                >
                  {value ? 'In this list' : 'All'}
                  {value && <span className="opacity-80">{sheets.size}</span>}
                </button>
              ))}
            </div>
            {!isFiltered && !mine && (
              <p className="text-note text-quiet max-2xl:hidden">
                Try{' '}
                {EXAMPLES.map((example, index) => (
                  <span key={example}>
                    {index > 0 && (index === EXAMPLES.length - 1 ? ' or ' : ', ')}
                    <button
                      type="button"
                      onClick={() => setQuery(example)}
                      className="font-medium text-ink underline decoration-accent-ink/60 underline-offset-3 hover:decoration-accent-ink"
                    >
                      {example}
                    </button>
                  </span>
                ))}
              </p>
            )}
            <p aria-live="polite" className="ml-auto text-small text-quiet max-sm:sr-only">
              {plural(hits.length, 'weapon')}
            </p>
          </div>

          {hits.length > 0 ? (
            <WeaponTable
              // A new result starts at the top, or where the player left it.
              key={view}
              view={view}
              armory={armory}
              listId={list.id}
              hits={hits}
              sheets={sheets}
              sorting={{ key: sort, reversed }}
              onSort={(next) =>
                update({ sort: next.key, reversed: next.reversed ? true : undefined })
              }
            />
          ) : (
            <NoHits
              isEmpty={mine && sheets.size === 0}
              elsewhere={mine ? found.length : 0}
              onShowAll={() => update({ mine: undefined })}
              onReset={() => {
                setQuery('')
                update(toSearch({}))
              }}
            />
          )}
        </main>
      </div>
      <DetailsDialog
        open={editing}
        onOpenChange={setEditing}
        details={list}
        onSave={(details) => session.setDetails(details)}
      />
    </div>
  )
}

const Figure = ({ label, value }: { label: string; value: number }) => (
  <div className="flex flex-col-reverse text-right">
    <dt className="text-note text-quiet">{label}</dt>
    <dd className="text-lead leading-6 font-bold tabular-nums">{value.toLocaleString('en')}</dd>
  </div>
)

interface NoHitsProps {
  /** The wishlist has no weapon at all. */
  isEmpty: boolean
  /** Weapons that match but are not in the list. */
  elsewhere: number
  onShowAll: () => void
  onReset: () => void
}

function NoHits({ isEmpty, elsewhere, onShowAll, onReset }: NoHitsProps) {
  const showAll = elsewhere > 0 && (
    <Button look="primary" onClick={onShowAll}>
      Show {plural(elsewhere, 'weapon')} from the whole game
    </Button>
  )
  return (
    <div className="sheen border-dashed">
      {isEmpty ? (
        <EmptyState icon={Target} title="This list is still empty" actions={showAll}>
          Open any weapon and pick a perk. It then shows up here.
        </EmptyState>
      ) : (
        <EmptyState
          icon={SearchX}
          title="Nothing matches"
          actions={
            <>
              {showAll}
              <Button look="outline" onClick={onReset}>
                Clear search and filters
              </Button>
            </>
          }
        >
          Search for a name, a type, or perks such as “Outlaw + Kill Clip”.
        </EmptyState>
      )}
    </div>
  )
}
