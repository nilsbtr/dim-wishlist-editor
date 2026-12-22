import { useHotkey } from '@tanstack/react-hotkeys'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { serializeWishlist } from '../../domain/dim/serialize.ts'
import type { WeaponSearch } from '../../domain/search.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { Browser } from '../browser/browser.tsx'
import type { EditorSearch } from '../browser/search-params.ts'
import { Sheet } from '../sheet/sheet.tsx'
import { Versions } from '../sheet/versions.tsx'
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
  const navigate = useNavigate({ from: '/lists/$listId' })
  const show = (hash: number | undefined) =>
    void navigate({ to: '.', search: (previous) => ({ ...previous, weapon: hash }) })
  const showChanged = (hash: number | undefined) => {
    if (hash !== undefined && hash !== params.weapon) show(hash)
  }

  useHotkey('Mod+Z', () => showChanged(session.undo()), { ignoreInputs: true })
  useHotkey('Mod+Shift+Z', () => showChanged(session.redo()), { ignoreInputs: true })
  useHotkey('/', () => document.querySelector<HTMLElement>('[data-search]')?.focus(), {
    ignoreInputs: true,
  })

  const exportList = () => {
    const rolls = [...sheets].flatMap(([weapon, entries]) =>
      entries.map((roll) => ({ ...roll, weapon })),
    )
    downloadText(`${list.name}.txt`, serializeWishlist(armory, { ...list, rolls }).text)
  }

  const weapon = params.weapon === undefined ? undefined : armory.weapon(params.weapon)
  const rolls = weapon ? (sheets.get(weapon.hash) ?? []) : []
  const versions = weapon ? armory.versionsOf(weapon.hash) : []
  const wanted = weapon && params.q ? search.perksIn(weapon.hash, params.q) : []

  return (
    <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[19rem_minmax(0,1fr)] 2xl:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="lg:col-span-2">
        <TopBar
          name={list.name}
          canUndo={canUndo}
          canRedo={canRedo}
          saveFailed={saveFailed}
          onRename={(name) => session.setDetails({ name })}
          onUndo={() => showChanged(session.undo())}
          onRedo={() => showChanged(session.redo())}
          onExport={exportList}
        />
      </div>
      <Browser
        armory={armory}
        search={search}
        params={params}
        sheets={sheets}
        className={cx(weapon && 'max-lg:hidden')}
      />
      <main
        key={weapon?.hash}
        className={cx('min-h-0 overflow-y-auto bg-raised', !weapon && 'max-lg:hidden')}
      >
        {weapon ? (
          <div className="max-w-7xl px-7 pt-6 pb-16 2xl:px-10 max-sm:px-4 max-sm:pt-4">
            <Button className="mb-3 -ml-2.5 text-quiet lg:hidden" onClick={() => show(undefined)}>
              <ArrowLeft size={16} /> All weapons
            </Button>
            <Sheet
              armory={armory}
              weapon={weapon}
              rolls={rolls}
              wanted={wanted}
              onChange={(next, key) => session.setRolls([[weapon.hash, next]], key)}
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
            </Sheet>
          </div>
        ) : (
          <div className="grid h-full place-content-center px-8">
            <p className="text-title font-semibold font-stretch-expanded">Choose a weapon</p>
            <p className="mt-1 max-w-sm text-quiet">
              Its perks open here. You can also search for perks, for example{' '}
              <button
                type="button"
                className="text-ink underline"
                onClick={() =>
                  void navigate({
                    to: '.',
                    search: (previous) => ({ ...previous, q: 'Reconstruction + Bait and Switch' }),
                  })
                }
              >
                Reconstruction + Bait and Switch
              </button>
              .
            </p>
          </div>
        )}
      </main>
    </div>
  )
}
