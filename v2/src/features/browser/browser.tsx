import { useNavigate } from '@tanstack/react-router'
import { Search, X } from 'lucide-react'
import { useDeferredValue, useEffect, useRef, useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import type { WeaponHit, WeaponSearch } from '../../domain/search.ts'
import type { Sheets } from '../../storage/session.ts'
import { cx } from '../../ui/classes.ts'
import { Filters } from './filters.tsx'
import { type EditorSearch, FILTER_KEYS, filtersOf } from './search-params.ts'
import { WeaponList } from './weapon-list.tsx'

interface BrowserProps {
  armory: Armory
  search: WeaponSearch
  params: EditorSearch
  sheets: Sheets
  className?: string
}

/** The left pane: search, filters and the matching weapons. */
export function Browser({ armory, search, params, sheets, className }: BrowserProps) {
  const navigate = useNavigate({ from: '/lists/$listId' })
  const update = (changes: Partial<EditorSearch>) =>
    void navigate({
      to: '.',
      search: (previous) => ({ ...previous, ...changes }),
      replace: true,
      resetScroll: false,
    })

  const [query, setQuery] = useState(params.q ?? '')
  useSyncedQuery(query, setQuery, params.q ?? '', (q) => update({ q: q || undefined }))

  const wanted = useDeferredValue(query)
  const filters = filtersOf(params)
  const found = search.find(wanted, { filters, sort: params.sort ?? 'newest' })
  const mine = found.filter(({ weapon }) => sheets.has(weapon.hash))
  const hits = params.mine ? mine : found

  return (
    <section aria-label="Weapons" className={cx('flex min-h-0 flex-col', className)}>
      <div className="flex flex-col gap-2 px-4 pb-2">
        <div className="relative">
          <Search size={16} className="absolute top-2.5 left-3 text-quiet" />
          <input
            type="search"
            data-search
            aria-label="Search weapons or perks"
            placeholder="Weapon, type or perks"
            value={query}
            onChange={({ target }) => setQuery(target.value)}
            className="h-9 w-full rounded-md bg-raised pr-9 pl-9 placeholder:text-quiet [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="absolute top-0 right-0 grid size-9 place-items-center text-quiet hover:text-ink"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div role="group" aria-label="Show" className="flex">
            {([undefined, true] as const).map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={params.mine === value}
                onClick={() => update({ mine: value })}
                className="h-8 border-line text-small text-quiet not-first:ml-4 hover:text-ink aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:underline aria-pressed:decoration-2 aria-pressed:underline-offset-6"
              >
                {value ? `In this list ${sheets.size}` : 'All weapons'}
              </button>
            ))}
          </div>
          <Filters
            armory={armory}
            filters={filters}
            onChange={(next) =>
              update(
                Object.fromEntries(
                  FILTER_KEYS.map((key) => [key, next[key]?.length ? next[key] : undefined]),
                ),
              )
            }
          />
        </div>
      </div>
      {hits.length > 0 ? (
        <WeaponList
          // A new result starts at the top.
          key={JSON.stringify([wanted, filters, params.mine])}
          armory={armory}
          hits={hits}
          query={wanted}
          sheets={sheets}
          selected={params.weapon}
        />
      ) : (
        <NoHits
          found={found}
          mine={params.mine}
          query={query}
          onShowAll={() => update({ mine: undefined })}
        />
      )}
    </section>
  )
}

interface NoHitsProps {
  found: WeaponHit[]
  mine: true | undefined
  query: string
  onShowAll: () => void
}

function NoHits({ found, mine, query, onShowAll }: NoHitsProps) {
  return (
    <div className="px-4 py-6 text-small text-quiet">
      {mine ? (
        <>
          <p>{query ? 'No weapon in this list matches.' : 'This list is still empty.'}</p>
          {found.length > 0 && (
            <button type="button" onClick={onShowAll} className="mt-1 text-ink underline">
              Show {plural(found.length, 'weapon')} from the whole game
            </button>
          )}
        </>
      ) : (
        <p>Nothing matches. Search for a name, a type, or perks such as “Outlaw + Kill Clip”.</p>
      )}
    </div>
  )
}

/** Keeps the text field quick and writes it to the address shortly after. */
function useSyncedQuery(
  query: string,
  setQuery: (query: string) => void,
  saved: string,
  save: (query: string) => void,
) {
  const written = useRef(saved)
  useEffect(() => {
    // Someone else changed the address, for example the back button.
    if (saved !== written.current) {
      written.current = saved
      setQuery(saved)
    }
  }, [saved, setQuery])
  useEffect(() => {
    if (query === written.current) return undefined
    const timer = setTimeout(() => {
      written.current = query
      save(query)
    }, 250)
    return () => clearTimeout(timer)
  })
}
