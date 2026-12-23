import { useNavigate } from '@tanstack/react-router'
import { SearchX, Target } from 'lucide-react'
import { useDeferredValue, useRef, useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import { findProblems } from '../../domain/roll.ts'
import { isForAll } from '../../domain/roll-filter.ts'
import type { WeaponSearch } from '../../domain/search.ts'
import type { Roll } from '../../storage/db.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { fieldClass, textLinkClass } from '../../ui/popup.ts'
import { Segmented } from '../../ui/segmented.tsx'
import { SkipLinks } from '../../ui/skip-links.tsx'
import { EmptyState } from '../../ui/surfaces.tsx'
import { EditorBar } from '../shell/editor-bar.tsx'
import { SearchBox } from '../shell/search-box.tsx'
import { Correction } from './correction.tsx'
import { FilterDrawer, Filters } from './filters.tsx'
import { kindsOf, resultsFor, sortingOf } from './results.ts'
import { type BrowserSearch, filtersOf, toSearch } from './search-params.ts'
import { WeaponTable } from './weapon-table.tsx'
import { useShortcut } from '../../ui/use-shortcut.ts'

const WEAPONS = 'weapons'
const EXAMPLES = ['Outlaw + Kill Clip', 'Void hand cannon', 'Fatebringer']

interface BrowserPageProps {
  armory: Armory
  search: WeaponSearch
  session: ListSession
  params: BrowserSearch
}

/** One wishlist: every weapon of the game to choose from, or only those that have rolls. */
export function BrowserPage({ armory, search, session, params }: BrowserPageProps) {
  const { list, sheets, canEdit } = useSyncExternalStore(session.subscribe, session.getState)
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
  useShortcut('/', startSearch)
  useShortcut('Mod+K', startSearch, {})

  const wanted = useDeferredValue(query)
  const isSearching = wanted !== query
  const filters = filtersOf(params)
  const { mine = false, picked = false } = params
  const kinds = kindsOf(params)
  const sorting = sortingOf(params)
  const resultsOf = (text: string) => resultsFor({ armory, search, sheets }, { ...params, q: text })
  const { corrected, found, own, withPicks, asksForPerks, hits } = resultsOf(wanted)
  const view = JSON.stringify([list.id, wanted, filters, mine, picked, kinds, sorting])
  const isNew =
    canEdit && sheets.size === 0 && !mine && query === '' && Object.keys(filters).length === 0
  const open = (weapon: number) =>
    void navigate({
      to: '/lists/$listId/weapons/$weapon',
      params: { weapon },
      search: { ...params, q: query || undefined },
    })

  const count = (isMeant: (sheet: [number, Roll[]]) => boolean) =>
    [...sheets].filter(isMeant).length
  const filterProps = {
    armory,
    filters,
    onChange: (next: typeof filters) => update(toSearch(next)),
    kinds: mine ? kinds : undefined,
    special: {
      problem: count(([hash, rolls]) => findProblems(armory, hash, rolls).some(Boolean)),
      any: count(([, rolls]) => rolls.some(isForAll)),
    },
    onKindsChange: (next: typeof kinds) => update({ roll: next.length > 0 ? next : undefined }),
    onReset: () => update({ ...toSearch({}), roll: undefined }),
  }
  const hasFilters = kinds.length > 0 || Object.keys(filters).length > 0
  const showAll = () => update({ mine: undefined, roll: undefined, picked: undefined })
  const scope = (
    <Segmented
      label="Show"
      value={mine ? 'own' : 'all'}
      options={[
        { value: 'all', label: <ScopeLabel name="All" count={found.length} /> },
        { value: 'own', label: <ScopeLabel name="In this list" count={own.length} /> },
      ]}
      onChange={(value) => (value === 'own' ? update({ mine: true }) : showAll())}
      className="shrink-0 max-lg:min-w-0 max-lg:grow sm:max-lg:max-w-80"
    />
  )

  return (
    <div className="flex h-dvh flex-col">
      <SkipLinks targets={[[WEAPONS, 'the weapons']]} />
      <EditorBar armory={armory} session={session}>
        <SearchBox
          hasText={query !== ''}
          onClear={() => {
            setQuery('')
            field.current?.focus()
          }}
          className="max-lg:w-80 max-sm:order-last max-sm:w-full"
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
          className="flex w-78 shrink-0 flex-col gap-4 overflow-y-auto border-r border-line/60 fade-below p-4 max-lg:hidden"
        >
          {scope}
          <Filters {...filterProps} />
        </aside>
        <main
          ref={results}
          id={WEAPONS}
          tabIndex={-1}
          aria-busy={isSearching}
          className="flex min-w-0 grow flex-col gap-3 p-4 outline-none max-sm:p-3"
        >
          <div className="flex items-center gap-2.5 lg:hidden">
            <FilterDrawer {...filterProps} found={hits.length} />
            {scope}
          </div>
          {isNew && (
            <p className="px-1 text-small text-quiet">
              Pick a weapon to choose the perks you want on it. Try{' '}
              {EXAMPLES.map((example, index) => (
                <span key={example}>
                  {index > 0 && (index === EXAMPLES.length - 1 ? ' or ' : ', ')}
                  <button type="button" onClick={() => setQuery(example)} className={textLinkClass}>
                    {example}
                  </button>
                </span>
              ))}
            </p>
          )}
          {(corrected || (mine && asksForPerks)) && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
              {corrected && <Correction typed={wanted} corrected={corrected} />}
              {mine && asksForPerks && (
                <Segmented
                  label="Perks of the search"
                  value={picked ? 'picked' : 'possible'}
                  options={[
                    {
                      value: 'possible',
                      label: <ScopeLabel name="Can have it" count={own.length} />,
                    },
                    {
                      value: 'picked',
                      label: <ScopeLabel name="Picked in a roll" count={withPicks.length} />,
                    },
                  ]}
                  onChange={(value) => update({ picked: value === 'picked' ? true : undefined })}
                  className="-mx-1 max-sm:w-[calc(100%+0.5rem)] sm:w-88"
                />
              )}
            </div>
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
              sorting={sorting}
              isOwn={mine}
              kinds={kinds}
              isSearching={wanted.trim() !== ''}
              onSort={(next) =>
                update({ sort: next.key, reversed: next.reversed ? true : undefined })
              }
            />
          ) : (
            <NoHits
              isEmpty={mine && sheets.size === 0}
              canEdit={canEdit}
              elsewhere={mine ? found.length : 0}
              possible={mine && picked ? own.length : 0}
              unfiltered={
                hasFilters
                  ? resultsFor({ armory, search, sheets }, { q: wanted, mine: params.mine }).hits
                      .length
                  : 0
              }
              onUnfilter={filterProps.onReset}
              onShowPossible={() => update({ picked: undefined })}
              onShowAll={showAll}
              onReset={() => {
                setQuery('')
                filterProps.onReset()
              }}
            />
          )}
        </main>
      </div>
    </div>
  )
}

/** The numbers follow the search and the filters. */
const ScopeLabel = ({ name, count }: { name: string; count: number }) => (
  <>
    {name}
    <span className="text-note tabular-nums">{count.toLocaleString('en')}</span>
  </>
)

interface NoHitsProps {
  /** The wishlist has no weapon at all. */
  isEmpty: boolean
  canEdit: boolean
  /** Weapons that match but are not in the list. */
  elsewhere: number
  /** Weapons of the list that could have the perks, although no roll asks for them. */
  possible: number
  /** Weapons that match without the filters. */
  unfiltered: number
  onUnfilter: () => void
  onShowPossible: () => void
  onShowAll: () => void
  onReset: () => void
}

function NoHits(props: NoHitsProps) {
  const { isEmpty, canEdit, elsewhere, possible, unfiltered } = props
  const { onUnfilter, onShowPossible, onShowAll, onReset } = props
  const showAll = elsewhere > 0 && (
    <Button look="primary" onClick={onShowAll}>
      Show {plural(elsewhere, 'weapon')} from the whole game
    </Button>
  )
  return (
    <div className="sheen border-dashed">
      {isEmpty ? (
        <EmptyState icon={Target} title="This list is still empty" actions={showAll}>
          {canEdit
            ? 'Open any weapon and pick a perk. It then shows up here.'
            : 'Nobody has added a weapon yet. It shows up here once somebody does.'}
        </EmptyState>
      ) : (
        <EmptyState
          icon={SearchX}
          title={possible > 0 ? 'No roll asks for it' : 'Nothing matches'}
          actions={
            <>
              {possible > 0 ? (
                <Button look="primary" onClick={onShowPossible}>
                  Show {plural(possible, 'weapon')} that can have it
                </Button>
              ) : unfiltered > 0 ? (
                <Button look="primary" onClick={onUnfilter}>
                  Show {plural(unfiltered, 'weapon')} without the filters
                </Button>
              ) : (
                showAll
              )}
              <Button look="outline" onClick={onReset}>
                Clear search and filters
              </Button>
            </>
          }
        >
          {possible > 0
            ? 'None of your rolls has these perks picked.'
            : 'Search for a name, a type, or perks such as “Outlaw + Kill Clip”.'}
        </EmptyState>
      )}
    </div>
  )
}
