import { useHotkey } from '@tanstack/react-hotkeys'
import { useNavigate } from '@tanstack/react-router'
import { useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import type { WeaponSearch } from '../../domain/search.ts'
import type { ListSession } from '../../storage/session.ts'
import { Breadcrumbs } from '../shell/breadcrumbs.tsx'
import { ListActions, SaveWarning } from '../shell/list-actions.tsx'
import { QuickOpen } from './quick-open.tsx'
import { RecentBar } from './recent-bar.tsx'
import { Versions } from './versions.tsx'
import { WeaponCard } from './weapon-card.tsx'
import { Workspace } from './workspace.tsx'

interface WeaponPageProps {
  armory: Armory
  search: WeaponSearch
  session: ListSession
  weapon: CatalogWeapon
  /** The search that led here. The perks it asks for are pointed out. */
  query: string | undefined
}

/** One weapon of a wishlist and its rolls. */
export function WeaponPage({ armory, search, session, weapon, query }: WeaponPageProps) {
  const { list, sheets } = useSyncExternalStore(session.subscribe, session.getState)
  const navigate = useNavigate({ from: '/lists/$listId/weapons/$weapon' })
  const [searching, setSearching] = useState(false)
  const { hash } = weapon
  const rolls = sheets.get(hash) ?? []
  const versions = armory.versionsOf(hash)
  const recent = list.recent ?? []

  const open = (next: number, q?: string) => {
    if (next === hash) return
    void navigate({
      to: '.',
      params: (params) => ({ ...params, weapon: next }),
      search: (previous) => (q === undefined ? previous : { ...previous, q: q || undefined }),
    })
  }
  useHotkey('/', () => setSearching(true), { ignoreInputs: true })
  useHotkey('Mod+K', () => setSearching(true))

  return (
    <div className="flex flex-col lg:h-[calc(100dvh-3.5rem-1px)]">
      <SaveWarning session={session} />
      <div className="mx-auto flex min-h-0 w-full max-w-480 grow max-lg:flex-col">
        <RecentBar
          armory={armory}
          listId={list.id}
          recent={recent}
          sheets={sheets}
          selected={hash}
          onSearch={() => setSearching(true)}
        />
        <main className="flex min-h-0 min-w-0 grow flex-col gap-4 px-6 pt-3 pb-5 max-lg:pb-24 max-sm:px-4">
          <div className="flex h-10 shrink-0 items-center justify-between gap-4">
            <Breadcrumbs list={list}>{weapon.name}</Breadcrumbs>
            <ListActions armory={armory} session={session} onStep={open} />
          </div>
          <WeaponCard armory={armory} weapon={weapon}>
            {versions.length > 0 && (
              <Versions
                armory={armory}
                versions={versions}
                rolls={rolls}
                sheets={sheets}
                onOpen={open}
                onCopy={(changes) => session.setRolls(changes)}
              />
            )}
          </WeaponCard>
          <Workspace
            key={hash}
            armory={armory}
            weapon={weapon}
            rolls={rolls}
            wanted={query ? search.perksIn(hash, query) : []}
            onChange={(next, key) => session.setRolls([[hash, next]], key)}
          />
        </main>
      </div>
      <QuickOpen
        open={searching}
        onOpenChange={setSearching}
        armory={armory}
        search={search}
        sheets={sheets}
        recent={recent.filter((other) => other !== hash)}
        onPick={(next, q) => {
          setSearching(false)
          open(next, q)
        }}
      />
    </div>
  )
}
