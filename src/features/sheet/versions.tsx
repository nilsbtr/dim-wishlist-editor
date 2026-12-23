import { Popover } from '@base-ui/react/popover'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { plural, releaseName, TAG_LABELS } from '../../domain/labels.ts'
import { adaptPerks } from '../../domain/roll.ts'
import type { Roll } from '../../storage/db.ts'
import { createRoll, type RollsChange, type Sheets } from '../../storage/session.ts'
import { Button, buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'
import { popupClass } from '../../ui/popup.ts'

/** Copies rolls to another version of the weapon and says what could not be copied. */
export function copyRolls(armory: Armory, source: Roll[], target: number, existing: Roll[]) {
  const known = new Set(existing.map(({ perks }) => JSON.stringify(perks)))
  const copies: Roll[] = []
  const missing = new Set<string>()
  for (const roll of source) {
    const { perks, dropped, lost } = adaptPerks(armory, roll.perks, target)
    for (const name of [...dropped, ...lost]) missing.add(name)
    if (lost.length > 0 || known.has(JSON.stringify(perks))) continue
    copies.push(createRoll({ ...roll, perks }))
  }
  return { copies, missing: [...missing] }
}

interface VersionsProps {
  armory: Armory
  weapon: number
  /** All others of the same weapon. */
  versions: CatalogWeapon[]
  rolls: Roll[]
  sheets: Sheets
  /** The export adds the rolls to duplicates by itself. */
  sharesWithDuplicates: boolean
  /** Copying the rolls is an edit too. */
  canEdit: boolean
  onOpen: (weapon: number) => void
  onCopy: (changes: [weapon: number, change: RollsChange][]) => void
}

/** DIM treats every version of a weapon separately, so rolls have to be copied to each of them. */
export function Versions(props: VersionsProps) {
  const { armory, weapon, versions, rolls, sheets, sharesWithDuplicates, onOpen, onCopy } = props
  const canCopy = props.canEdit && rolls.length > 0
  const [results, setResults] = useState<Record<number, string>>({})
  const covered = sharesWithDuplicates ? armory.duplicatesOf(weapon) : []
  const targets = versions.filter((version) => !covered.includes(version))
  /** Where the rolls are not copied to yet. */
  const open = targets.filter(({ hash }) => results[hash] === undefined)

  const copyTo = (chosen: CatalogWeapon[]) => {
    const messages = { ...results }
    const changes = chosen.flatMap(({ hash }): [number, RollsChange][] => {
      const { copies, missing } = copyRolls(armory, rolls, hash, sheets.get(hash) ?? [])
      const lacks = missing.length > 0 && `Does not have ${missing.join(', ')}.`
      const copied =
        copies.length > 0
          ? copies.length < rolls.length
            ? `Copied ${copies.length} of ${rolls.length} rolls.`
            : `Copied ${plural(copies.length, 'roll')}.`
          : !lacks && 'Already has these rolls.'
      messages[hash] = [copied, lacks].filter(Boolean).join(' ')
      return copies.length > 0 ? [[hash, (now) => [...now, ...copies]]] : []
    })
    setResults(messages)
    if (changes.length > 0) onCopy(changes)
  }

  return (
    <Popover.Root onOpenChange={() => setResults({})}>
      <Popover.Trigger className={buttonClass({ look: 'outline', size: 'small' })}>
        {plural(versions.length, 'other version')}
        <ChevronDown size={16} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={6} className="z-40">
          <Popover.Popup className={cx(popupClass, 'w-96 max-w-[calc(100vw-1.5rem)] p-3')}>
            <Popover.Description className="px-1 pb-2 text-small text-quiet">
              {targets.length === 0
                ? 'The game has this weapon more than once. Your rolls count for all of them.'
                : props.canEdit
                  ? 'DIM matches each version separately. Copy your rolls to the ones you want to keep too.'
                  : 'DIM matches each version separately, so each of them has its own rolls.'}
            </Popover.Description>
            <ul className="-mx-1 max-h-80 overflow-y-auto">
              {versions.map((version) => (
                <li
                  key={version.hash}
                  className="group relative flex items-center gap-2.5 rounded-md px-1 py-1.5 transition-colors hover:bg-ink/6"
                >
                  <WeaponIcon
                    icon={version.icon}
                    watermark={armory.catalog.watermarks[version.watermark ?? -1]}
                    rarity={version.rarity}
                    className="size-10"
                  />
                  <div className="min-w-0 grow text-note text-quiet">
                    <button
                      type="button"
                      onClick={() => onOpen(version.hash)}
                      className="block max-w-full truncate text-left text-small font-medium text-ink outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:outline-2 focus-visible:after:outline-ink"
                    >
                      {version.name}
                    </button>
                    <p>
                      {covered.includes(version)
                        ? `${describeDuplicate(armory, weapon, version)}. Your rolls count for it too.`
                        : describeVersion(armory, version, sheets)}
                    </p>
                    <p role="status" className="font-medium text-ink empty:hidden">
                      {results[version.hash]}
                    </p>
                  </div>
                  {canCopy && open.includes(version) && (
                    <Button
                      look="outline"
                      size="small"
                      className="relative bg-float"
                      aria-label={`Copy to ${version.name}, ${releaseName(version.release)}`}
                      onClick={() => copyTo([version])}
                    >
                      Copy
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            {canCopy && open.length > 1 && (
              <Button look="primary" className="mt-2" onClick={() => copyTo(open)}>
                Copy {plural(rolls.length, 'roll')} to{' '}
                {open.length === targets.length ? 'all' : 'the other'} {open.length}
              </Button>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function describeDuplicate(armory: Armory, weapon: number, { hash, tags }: CatalogWeapon) {
  const fromHolofoil = armory.weapon(weapon)?.tags?.includes('holofoil')
  const plain = fromHolofoil ? 'Normal version' : 'Same weapon'
  const name = tags?.includes('holofoil') ? 'Holofoil' : plain
  return [name, armory.distinction(hash)].filter(Boolean).join(' ')
}

function describeVersion(armory: Armory, version: CatalogWeapon, sheets: Sheets) {
  const { hash, release, tags = [] } = version
  const count = sheets.get(hash)?.length ?? 0
  return [
    releaseName(release),
    ...tags.map((tag) => TAG_LABELS[tag].toLowerCase()),
    armory.distinction(hash),
    count > 0 && `has ${plural(count, 'roll')}`,
  ]
    .filter(Boolean)
    .join(', ')
}
