import { useHotkey } from '@tanstack/react-hotkeys'
import { useNavigate } from '@tanstack/react-router'
import { SearchX, Target } from 'lucide-react'
import { useDeferredValue, useRef, useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import type { WeaponSearch } from '../../domain/search.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { fieldClass } from '../../ui/popup.ts'
import { EmptyState } from '../../ui/surfaces.tsx'
import { EditorBar } from '../shell/editor-bar.tsx'
import { SearchBox } from '../shell/search-box.tsx'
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
  const results = useRef<HTMLElement>(null)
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
  const startSearch = () => {
    field.current?.focus()
    // Typing replaces the last search.
    field.current?.select()
  }
  useHotkey('/', startSearch, { ignoreInputs: true })
  useHotkey('Mod+K', startSearch)

  const wanted = useDeferredValue(query)
  const isSearching = wanted !== query
  const filters = filtersOf(params)
  const { sort, reversed = false, mine = false } = params
  const resultsOf = (text: string) => {
    const found = search.find(text, { filters })
    const own = found.filter(({ weapon }) => sheets.has(weapon.hash))
    const inView = mine ? own : found
    return { found, own, hits: sort ? sortHits(inView, sort, reversed, sheets) : inView }
  }
  const { found, own, hits } = resultsOf(wanted)
  const view = JSON.stringify([list.id, wanted, filters, mine, sort, reversed])
  const isNew = sheets.size === 0 && !mine && query === '' && Object.keys(filters).length === 0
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
  const scope = (
    <Scope
      all={found.length}
      own={own.length}
      mine={mine}
      onChange={(value) => update({ mine: value || undefined })}
    />
  )

  return (
    <div className="flex h-dvh flex-col">
      <EditorBar armory={armory} session={session}>
        <SearchBox
          hasText={query !== ''}
          onClear={() => {
            setQuery('')
            field.current?.focus()
          }}
          className="max-lg:w-80 max-sm:order-last max-sm:w-full max-sm:px-1"
        >
          <input
            ref={field}
            type="search"
            aria-label="Search weapons or perks"
            placeholder="Search weapons or perks"
            value={query}
            onChange={({ target }) => setQuery(target.value)}
            onKeyDown={(event) => {
              // The results on screen may still belong to the text before the last letter.
              if (event.key === 'Enter') {
                const [first] = isSearching ? resultsOf(query).hits : hits
                if (first) open(first.weapon.hash)
              }
              if (event.key !== 'ArrowDown' || isSearching) return
              event.preventDefault()
              results.current?.querySelector<HTMLElement>('[data-index]')?.focus()
            }}
            className={cx(
              fieldClass,
              'h-9 pr-9 pl-8.5 max-sm:h-10 [&::-webkit-search-cancel-button]:hidden',
            )}
          />
        </SearchBox>
      </EditorBar>

      <div className="mx-auto flex min-h-0 w-full max-w-480 grow">
        <aside
          aria-label="Filters"
          className="flex w-78 shrink-0 flex-col gap-4 overflow-y-auto border-r border-line/60 p-4 max-lg:hidden"
        >
          {scope}
          <Filters {...filterProps} />
        </aside>
        <main
          ref={results}
          aria-busy={isSearching}
          className="flex min-w-0 grow flex-col gap-3 p-4 max-sm:p-3"
        >
          <div className="flex items-center gap-2.5 lg:hidden">
            <FilterDrawer {...filterProps} />
            {scope}
          </div>
          {isNew && (
            <p className="px-1 text-small text-quiet">
              Pick a weapon to choose the perks you want on it. Try{' '}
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
          <p aria-live="polite" className="sr-only">
            {plural(hits.length, 'weapon')}
          </p>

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
    </div>
  )
}

interface ScopeProps {
  /** Matches in the whole game and in this wishlist. */
  all: number
  own: number
  mine: boolean
  onChange: (mine: boolean) => void
}

/** Switches between all weapons and those of the wishlist. The numbers follow the search. */
const Scope = ({ all, own, mine, onChange }: ScopeProps) => (
  <div
    role="group"
    aria-label="Show"
    className="flex shrink-0 rounded-md border bg-ink/4 p-0.75 max-lg:min-w-0 max-lg:grow sm:max-lg:max-w-80"
  >
    {[false, true].map((value) => (
      <button
        key={String(value)}
        type="button"
        aria-pressed={mine === value}
        onClick={() => onChange(value)}
        className="flex h-8 flex-1 items-center justify-center gap-2 rounded-[0.3rem] px-2 text-small font-medium whitespace-nowrap text-quiet transition-colors hover:text-ink aria-pressed:bg-accent/16 aria-pressed:text-accent-ink"
      >
        {value ? 'In this list' : 'All'}
        <span className="text-note tabular-nums opacity-80">
          {(value ? own : all).toLocaleString('en')}
        </span>
      </button>
    ))}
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
