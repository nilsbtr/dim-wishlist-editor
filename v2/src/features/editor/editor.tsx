import { useHotkey } from '@tanstack/react-hotkeys'
import { useNavigate } from '@tanstack/react-router'
import { useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { serializeWishlist } from '../../domain/dim/serialize.ts'
import type { WeaponSearch } from '../../domain/search.ts'
import type { ListSession } from '../../storage/session.ts'
import { Finder, FinderDialog } from '../browser/finder.tsx'
import { Rail } from '../browser/rail.tsx'
import type { EditorSearch } from '../browser/search-params.ts'
import { Versions } from '../sheet/versions.tsx'
import { Workspace } from '../sheet/workspace.tsx'
import { downloadText } from './download.ts'
import { TopBar } from './top-bar.tsx'

interface EditorProps {
  armory: Armory
  search: WeaponSearch
  session: ListSession
  params: EditorSearch
}

export function Editor({ armory, search, session, params }: EditorProps) {
  const { list, sheets, canUndo, canRedo, saveFailed } = useSyncExternalStore(
    session.subscribe,
    session.getState,
  )
  const weapon = params.weapon === undefined ? undefined : armory.weapon(params.weapon)
  const [finding, setFinding] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const navigate = useNavigate({ from: '/lists/$listId' })

  const show = (hash: number) => {
    setFinding(false)
    setScrolled(false)
    void navigate({ to: '.', search: (previous) => ({ ...previous, weapon: hash }) })
  }
  const showChanged = (hash: number | undefined) => {
    if (hash !== undefined && hash !== params.weapon) show(hash)
  }

  useHotkey('Mod+Z', () => showChanged(session.undo()), { ignoreInputs: true })
  useHotkey('Mod+Shift+Z', () => showChanged(session.redo()), { ignoreInputs: true })
  // Without a weapon the finder is already there.
  const find = () => {
    if (weapon) setFinding(true)
    else document.querySelector<HTMLElement>('[data-search]')?.focus()
  }
  useHotkey('/', find, { ignoreInputs: true })
  useHotkey('Mod+K', find)

  const exportList = () => {
    const rolls = [...sheets].flatMap(([hash, entries]) =>
      entries.map((roll) => ({ ...roll, weapon: hash })),
    )
    downloadText(`${list.name}.txt`, serializeWishlist(armory, { ...list, rolls }).text)
  }

  const finder = { armory, search, params, sheets, onOpen: show }
  const topBar = (
    <TopBar
      name={list.name}
      canUndo={canUndo}
      canRedo={canRedo}
      saveFailed={saveFailed}
      overlay={weapon !== undefined}
      element={weapon?.element ?? 'Kinetic'}
      scrolled={scrolled}
      {...(weapon && { onFind: find })}
      onRename={(name) => session.setDetails({ name })}
      onUndo={() => showChanged(session.undo())}
      onRedo={() => showChanged(session.redo())}
      onExport={exportList}
    />
  )

  if (!weapon)
    return (
      <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)]">
        {topBar}
        <main className="mx-auto w-full max-w-400 min-h-0">
          <h1 className="sr-only">Choose a weapon</h1>
          <Finder {...finder} />
        </main>
      </div>
    )

  const rolls = sheets.get(weapon.hash) ?? []
  const versions = armory.versionsOf(weapon.hash)
  const inList = armory.catalog.weapons.filter(({ hash }) => sheets.has(hash))
  return (
    <div className="relative grid h-dvh grid-rows-1 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
      {topBar}
      <div className="night absolute inset-x-0 top-0 h-14 bg-deep max-lg:hidden" />
      <Rail armory={armory} weapons={inList} sheets={sheets} selected={weapon.hash} onAdd={find} />
      <Workspace
        key={weapon.hash}
        armory={armory}
        weapon={weapon}
        rolls={rolls}
        wanted={params.q ? search.perksIn(weapon.hash, params.q) : []}
        onChange={(next, key) => session.setRolls([[weapon.hash, next]], key)}
        onScroll={(top) => setScrolled(top > 12)}
      >
        {versions.length > 0 && (
          <Versions
            armory={armory}
            versions={versions}
            rolls={rolls}
            sheets={sheets}
            onOpen={show}
            onCopy={(changes) => session.setRolls(changes)}
          />
        )}
      </Workspace>
      <FinderDialog {...finder} open={finding} onOpenChange={setFinding} />
    </div>
  )
}
