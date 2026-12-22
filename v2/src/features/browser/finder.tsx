import { Dialog } from '@base-ui/react/dialog'
import { useNavigate } from '@tanstack/react-router'
import { Search, X } from 'lucide-react'
import { useDeferredValue, useEffect, useRef, useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import type { WeaponFilters, WeaponHit, WeaponSearch } from '../../domain/search.ts'
import type { Sheets } from '../../storage/session.ts'
import { FilterFields, FilterPopover } from './filters.tsx'
import { type EditorSearch, FILTER_KEYS, filtersOf } from './search-params.ts'
import { WeaponCards } from './weapon-cards.tsx'

const EXAMPLES = ['Reconstruction + Bait and Switch', 'Void hand cannon', 'Fatebringer']

interface FinderProps {
  armory: Armory
  search: WeaponSearch
  params: EditorSearch
  sheets: Sheets
  onOpen: (weapon: number) => void
}

/** Finds a weapon by its name, its kind or the perks it can have. */
export function Finder({ armory, search, params, sheets, onOpen }: FinderProps) {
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
  const [first] = hits

  const filterProps = {
    armory,
    filters,
    onChange: (next: WeaponFilters) =>
      update(
        Object.fromEntries(
          FILTER_KEYS.map((key) => [key, next[key]?.length ? next[key] : undefined]),
        ),
      ),
  }

  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="px-8 pt-6 pb-4 max-sm:px-4 max-sm:pt-4 lg:col-span-2">
        <div className="relative">
          <Search
            aria-hidden
            className="absolute top-1/2 left-0 size-7 -translate-y-1/2 text-light max-sm:size-5"
          />
          <input
            type="search"
            data-search
            aria-label="Search weapons or perks"
            placeholder="Weapon, type or perks"
            value={query}
            onFocus={({ target }) => target.select()}
            onChange={({ target }) => setQuery(target.value)}
            onKeyDown={({ key }) => {
              if (key === 'Enter' && first) onOpen(first.weapon.hash)
            }}
            className="h-14 w-full border-b-2 border-line bg-transparent pr-12 pl-11 text-[1.75rem] font-bold outline-none font-stretch-112% placeholder:text-quiet/70 focus:border-light max-sm:h-12 max-sm:pl-8 max-sm:text-title [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-0 grid size-10 -translate-y-1/2 place-items-center text-quiet hover:text-ink"
            >
              <X size={20} />
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-small">
          <div role="group" aria-label="Show" className="flex gap-5">
            {([undefined, true] as const).map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={params.mine === value}
                onClick={() => update({ mine: value })}
                className="h-9 border-b-2 border-transparent text-quiet hover:text-ink aria-pressed:border-light aria-pressed:font-semibold aria-pressed:text-ink"
              >
                {value ? `In this list ${sheets.size}` : 'All weapons'}
              </button>
            ))}
          </div>
          <span className="lg:hidden">
            <FilterPopover {...filterProps} />
          </span>
          {!query && (
            <p className="text-quiet max-lg:hidden">
              Try{' '}
              {EXAMPLES.map((example, index) => (
                <span key={example}>
                  {index > 0 && (index === EXAMPLES.length - 1 ? ' or ' : ', ')}
                  <button
                    type="button"
                    onClick={() => setQuery(example)}
                    className="text-ink underline decoration-light underline-offset-3"
                  >
                    {example}
                  </button>
                </span>
              ))}
            </p>
          )}
          <p aria-live="polite" className="ml-auto text-quiet max-sm:sr-only">
            {plural(hits.length, 'weapon')}
          </p>
        </div>
      </div>
      <div className="min-h-0 overflow-y-auto px-8 pb-8 [scrollbar-width:thin] max-lg:hidden">
        <FilterFields {...filterProps} />
      </div>
      {hits.length > 0 ? (
        <WeaponCards
          // A new result starts at the top.
          key={JSON.stringify([wanted, filters, params.mine])}
          armory={armory}
          hits={hits}
          query={wanted}
          sheets={sheets}
          selected={params.weapon}
          onOpen={onOpen}
        />
      ) : (
        <NoHits
          found={found}
          mine={params.mine}
          query={query}
          onShowAll={() => update({ mine: undefined })}
        />
      )}
    </div>
  )
}

interface FinderDialogProps extends FinderProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** The same finder above the weapon that is open. */
export function FinderDialog({ open, onOpenChange, ...finder }: FinderDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-30 bg-deep/80 backdrop-blur-sm transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed inset-6 z-30 mx-auto max-w-400 overflow-hidden rounded-xl bg-ground shadow-float transition duration-150 outline-none data-ending-style:scale-98 data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0 max-sm:inset-0 max-sm:rounded-none">
          <Dialog.Title className="sr-only">Find a weapon</Dialog.Title>
          <Finder {...finder} />
          <Dialog.Close
            aria-label="Close"
            className="absolute top-1 right-1 grid size-9 place-items-center text-quiet hover:text-ink"
          >
            <X size={18} />
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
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
    <div className="px-8 py-6 max-sm:px-4 lg:pl-0">
      {mine ? (
        <>
          <p className="text-title font-bold">
            {query ? 'No weapon in this list matches' : 'This list is still empty'}
          </p>
          {found.length > 0 && (
            <button
              type="button"
              onClick={onShowAll}
              className="mt-1 underline decoration-light underline-offset-3"
            >
              Show {plural(found.length, 'weapon')} from the whole game
            </button>
          )}
        </>
      ) : (
        <>
          <p className="text-title font-bold">Nothing matches</p>
          <p className="mt-1 text-quiet">
            Search for a name, a type, or perks such as “Outlaw + Kill Clip”.
          </p>
        </>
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
