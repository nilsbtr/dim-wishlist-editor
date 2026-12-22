import { Autocomplete } from '@base-ui/react/autocomplete'
import { Dialog } from '@base-ui/react/dialog'
import { Search } from 'lucide-react'
import { useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { kindOf, plural, shortReleaseName } from '../../domain/labels.ts'
import type { WeaponHit, WeaponSearch } from '../../domain/search.ts'
import type { Sheets } from '../../storage/session.ts'
import { TagIcons } from '../../ui/badge.tsx'
import { cx } from '../../ui/classes.ts'
import { buttonClass } from '../../ui/button.tsx'
import { backdropClass, floatClass } from '../../ui/dialog.tsx'
import { WeaponIcon } from '../../ui/game-icon.tsx'
import { textLinkClass } from '../../ui/popup.ts'
import { Kbd } from '../../ui/surfaces.tsx'
import { Correction } from '../browser/correction.tsx'
import { RollMark } from '../../ui/roll-mark.tsx'

const LIMIT = 40

interface QuickOpenProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  armory: Armory
  search: WeaponSearch
  sheets: Sheets
  /** The search that is already active, so its other results are one click away. */
  initialQuery: string
  /** Shown before anything is typed. */
  recent: number[]
  onPick: (weapon: number, query: string) => void
  /** Shows everything that matches in the table. */
  onShowAll: (query: string) => void
}

/** Jumps to any weapon without leaving the page: type, press Enter. */
export function QuickOpen({ open, onOpenChange, ...props }: QuickOpenProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className={backdropClass} />
        <Dialog.Popup
          // While it fades out, keys already belong to the page again.
          inert={!open}
          className={cx(
            floatClass,
            'fixed inset-x-3 top-1.5 z-50 mx-auto max-w-xl origin-top overflow-hidden rounded-xl transition duration-150 data-ending-style:scale-97 data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0',
          )}
        >
          <Dialog.Title className="sr-only">Open a weapon</Dialog.Title>
          <Results {...props} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Of several releases of a weapon, the one with rolls is most likely meant. */
function ownFirst(hits: WeaponHit[], sheets: Sheets) {
  const places = new Map<string, number>()
  for (const [index, { weapon }] of hits.entries())
    if (!places.has(weapon.name)) places.set(weapon.name, index)
  const isOwn = ({ weapon }: WeaponHit) => Number(sheets.has(weapon.hash))
  return hits.toSorted(
    (a, b) => places.get(a.weapon.name)! - places.get(b.weapon.name)! || isOwn(b) - isOwn(a),
  )
}

type ResultsProps = Omit<QuickOpenProps, 'open' | 'onOpenChange'>

function Results(props: ResultsProps) {
  const { armory, search, sheets, initialQuery, recent, onPick, onShowAll } = props
  const [query, setQuery] = useState(initialQuery)
  // Never deferred: Enter right after the last letter must open what was typed.
  const corrected = search.correct(query)
  const found: WeaponHit[] = query.trim()
    ? ownFirst(search.find(corrected ?? query), sheets)
    : recent
        .flatMap((hash) => armory.weapon(hash) ?? [])
        .map((weapon) => ({ weapon, perks: [], asked: [] }))
  const hits = found.slice(0, LIMIT)

  return (
    <Autocomplete.Root
      inline
      open
      items={hits}
      filteredItems={hits}
      value={query}
      onValueChange={(value, { reason }) => {
        // Picking a weapon would put its name into the field while the window closes.
        if (reason !== 'item-press') setQuery(value)
      }}
      itemToStringValue={({ weapon }) => weapon.name}
      autoHighlight="always"
    >
      <div className="relative flex items-center gap-1 border-b pr-1.5">
        <Search
          size={18}
          aria-hidden
          className="absolute top-1/2 left-4 -translate-y-1/2 text-quiet"
        />
        <Autocomplete.Input
          aria-label="Search weapons or perks"
          placeholder="Weapon, type or perks"
          onFocus={({ currentTarget }) => currentTarget.select()}
          className="h-12 min-w-0 grow bg-transparent pl-11 outline-none"
        />
        <Dialog.Close
          aria-label="Close"
          className={buttonClass({ look: 'quiet', size: 'small' }, 'px-2.5')}
        >
          <span className="lg:hidden">Close</span>
          <Kbd className="max-lg:hidden">Esc</Kbd>
        </Dialog.Close>
      </div>
      {hits.length > 0 && corrected && (
        <div className="border-b border-line/60 px-4.5 py-2">
          <Correction typed={query} corrected={corrected} />
        </div>
      )}
      {hits.length > 0 && !query.trim() && (
        <p className="px-4.5 pt-3 pb-1 text-note font-medium text-quiet">Recently edited</p>
      )}
      <Autocomplete.Empty>
        <p className="px-5 py-8 text-center text-small text-quiet empty:hidden">
          {query.trim()
            ? 'Nothing matches. Try a name, a type or perks such as “Outlaw + Kill Clip”.'
            : 'Try “Outlaw + Kill Clip”, “void hand cannon” or a name.'}
        </p>
      </Autocomplete.Empty>
      <Autocomplete.List className="max-h-[min(28rem,64dvh)] scroll-py-1.5 overflow-y-auto py-1.5 data-empty:hidden">
        {({ weapon, perks }: WeaponHit) => {
          const rolls = sheets.get(weapon.hash) ?? []
          return (
            <Autocomplete.Item
              key={weapon.hash}
              value={{ weapon, perks }}
              onClick={() => onPick(weapon.hash, query)}
              className="mx-1.5 flex items-center gap-3 rounded-md px-3 py-2 outline-none select-none data-highlighted:bg-ink/9"
            >
              <WeaponIcon
                icon={weapon.icon}
                watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
                rarity={weapon.rarity}
                className="size-10"
              />
              <span className="min-w-0 grow">
                <span className="flex items-center gap-2 text-small font-medium">
                  <span className="truncate">{weapon.name}</span>
                  <TagIcons tags={weapon.tags} size={14} isInList />
                </span>
                {/* The release tells versions apart, so it stays when perks matched. */}
                <span className="flex gap-2 text-note text-quiet">
                  <span className="truncate">
                    {[
                      kindOf(weapon),
                      shortReleaseName(weapon.release),
                      armory.distinction(weapon.hash),
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                  {perks.length > 0 && (
                    <span className="max-w-3/5 shrink-0 truncate font-medium text-accent-ink">
                      {[...new Set(perks.map((perk) => armory.plug(perk)!.name))].join(', ')}
                    </span>
                  )}
                </span>
              </span>
              {rolls.length > 0 && (
                <span className="flex shrink-0 items-center gap-3 text-note text-quiet">
                  {plural(rolls.length, 'roll')}
                  <RollMark columns={armory.columns(weapon.hash)} roll={rolls[0]!} />
                </span>
              )}
            </Autocomplete.Item>
          )
        }}
      </Autocomplete.List>
      {found.length > LIMIT && (
        <p className="flex items-center justify-between gap-3 border-t px-4.5 py-2 text-note text-quiet">
          The first {LIMIT} of {found.length.toLocaleString('en')}
          <button type="button" onClick={() => onShowAll(query)} className={textLinkClass}>
            Show all in the table
          </button>
        </p>
      )}
    </Autocomplete.Root>
  )
}
