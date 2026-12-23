import { useLocation, useNavigate } from '@tanstack/react-router'
import { useEffect, useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { rollsFromDuplicates } from '../../domain/dim/serialize.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { rollFor } from '../../domain/roll-filter.ts'
import type { WeaponSearch } from '../../domain/search.ts'
import type { ListSession } from '../../storage/session.ts'
import { cx } from '../../ui/classes.ts'
import { fieldClass } from '../../ui/popup.ts'
import { kindsOf, resultsFor } from '../browser/results.ts'
import type { BrowserSearch } from '../browser/search-params.ts'
import { comeBackTo } from '../browser/weapon-table.tsx'
import { HereTag } from '../share/here-tag.tsx'
import { EditorBar } from '../shell/editor-bar.tsx'
import { SearchBox } from '../shell/search-box.tsx'
import { Stepper, useStepKeys } from '../shell/stepper.tsx'
import { QuickOpen } from './quick-open.tsx'
import { RecentBar } from './recent-bar.tsx'
import { Versions } from './versions.tsx'
import { WeaponCard } from './weapon-card.tsx'
import { PERKS, ROLLS, Workspace } from './workspace.tsx'
import { SkipLinks } from '../../ui/skip-links.tsx'
import { useShortcut } from '../../ui/use-shortcut.ts'

interface WeaponPageProps {
  armory: Armory
  search: WeaponSearch
  session: ListSession
  weapon: CatalogWeapon
  /** The table that led here. The perks its search asks for are pointed out. */
  params: BrowserSearch
}

/** One weapon of a wishlist and its rolls. */
export function WeaponPage({ armory, search, session, weapon, params }: WeaponPageProps) {
  const { list, sheets, canEdit } = useSyncExternalStore(session.subscribe, session.getState)
  const navigate = useNavigate({ from: '/lists/$listId/weapons/$weapon' })
  const [searching, setSearching] = useState(false)
  const { hash } = weapon
  const rolls = sheets.get(hash) ?? []
  const versions = armory.versionsOf(hash)
  const recent = list.recent ?? []
  const { q: query } = params
  /** The page before can lead to a certain roll. */
  const asked = useLocation({ select: ({ state }) => state.roll })

  /** The table as it was, so that changes of a roll do not shuffle the weapons that follow. */
  const look = () => {
    const { hits, found } = resultsFor({ armory, search, sheets }, params)
    const own = armory.catalog.weapons
      .filter((other) => sheets.has(other.hash))
      .toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
    return {
      address: JSON.stringify(params),
      order: hits.map((hit) => hit.weapon.hash),
      own: own.map((other) => other.hash),
      asked: new Map(found.map((hit) => [hit.weapon.hash, hit.asked])),
    }
  }
  const [table, setTable] = useState(look)
  if (table.address !== JSON.stringify(params)) setTable(look())
  const order = table.order.includes(hash) ? table.order : table.own

  const open = (next: number, q?: string) => {
    // Opening the same weapon with another search still points out other perks.
    if (next === hash && q === undefined) return
    void navigate({
      to: '.',
      params: (previous) => ({ ...previous, weapon: next }),
      search: (previous) => (q === undefined ? previous : { ...previous, q: q || undefined }),
    })
  }
  /** The way back still leads to the table, however many weapons are in between. */
  const step = (next: number) =>
    void navigate({
      to: '.',
      params: (previous) => ({ ...previous, weapon: next }),
      search: true,
      replace: true,
    })
  useStepKeys(order, hash, step)
  useEffect(() => comeBackTo(hash), [hash])
  useShortcut('/', () => setSearching(true))
  useShortcut('Mod+K', () => setSearching(true), {})

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <SkipLinks
        targets={[
          [PERKS, 'the perks'],
          // Small screens keep them in a drawer.
          [ROLLS, 'the rolls', 'max-lg:hidden'],
        ]}
      />
      <EditorBar
        armory={armory}
        session={session}
        weapon={weapon}
        onStep={open}
        stepper={
          <Stepper order={order} weapon={hash} onStep={step} className="mr-auto max-sm:hidden" />
        }
      >
        <SearchBox
          hasText={query !== undefined}
          onClear={() =>
            void navigate({
              to: '.',
              search: (previous) => ({ ...previous, q: undefined }),
              replace: true,
            })
          }
          className="max-lg:[&>button+button]:hidden"
        >
          {/* It opens a field of its own, because the results need room. */}
          <button
            type="button"
            aria-label={`Search weapons or perks${query ? `: ${query}` : ''}`}
            onClick={() => setSearching(true)}
            className={cx(
              fieldClass,
              'block h-9 cursor-text! truncate pr-9 pl-8.5 text-left max-lg:w-9 max-lg:cursor-pointer! pointer-coarse:h-11 max-lg:pointer-coarse:w-11 max-lg:border-transparent max-lg:bg-transparent max-lg:px-0',
              !query && 'text-quiet',
            )}
          >
            <span className="max-lg:hidden">{query || 'Search weapons or perks'}</span>
          </button>
        </SearchBox>
      </EditorBar>
      <div className="mx-auto flex min-h-0 w-full max-w-480 grow max-lg:flex-col">
        <RecentBar
          armory={armory}
          listId={list.id}
          recent={recent}
          sheets={sheets}
          selected={hash}
        />
        <main className="flex min-h-0 min-w-0 grow flex-col gap-3 p-4 max-lg:pb-24 max-sm:p-3 max-sm:pb-24 tight:p-3">
          <WeaponCard
            armory={armory}
            weapon={weapon}
            stepper={<Stepper order={order} weapon={hash} onStep={step} />}
            edge={<HereTag session={session} weapon={hash} />}
          >
            {versions.length > 0 && (
              <Versions
                armory={armory}
                weapon={hash}
                versions={versions}
                sharesWithDuplicates={list.options.duplicates}
                rolls={rolls}
                sheets={sheets}
                canEdit={canEdit}
                onOpen={open}
                onCopy={(changes) => session.setRolls(hash, changes)}
              />
            )}
          </WeaponCard>
          <Workspace
            key={hash}
            armory={armory}
            weapon={weapon}
            rolls={rolls}
            start={
              rolls.find(({ id }) => id === asked) ??
              rollFor(armory, hash, rolls, kindsOf(params), table.asked.get(hash) ?? []) ??
              rolls[0]
            }
            shared={list.options.duplicates ? rollsFromDuplicates(armory, sheets, hash) : []}
            options={list.options}
            canEdit={canEdit}
            wanted={query ? search.perksIn(hash, query) : []}
            onChange={(change, key) => session.setRolls(hash, [[hash, change]], key)}
          />
        </main>
      </div>
      <QuickOpen
        open={searching}
        onOpenChange={setSearching}
        armory={armory}
        search={search}
        sheets={sheets}
        initialQuery={query ?? ''}
        recent={recent.filter((other) => other !== hash)}
        onPick={(next, q) => {
          setSearching(false)
          open(next, q)
        }}
        onShowAll={(q) =>
          void navigate({
            to: '/lists/$listId',
            search: { q },
          })
        }
      />
    </div>
  )
}
