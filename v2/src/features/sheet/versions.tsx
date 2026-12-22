import { Popover } from '@base-ui/react/popover'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { plural, releaseName, TAG_LABELS } from '../../domain/labels.ts'
import { adaptPerks } from '../../domain/roll.ts'
import type { Roll } from '../../storage/db.ts'
import { createRoll, type Sheets } from '../../storage/session.ts'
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
  return { rolls: [...existing, ...copies], copied: copies.length, missing: [...missing] }
}

interface VersionsProps {
  armory: Armory
  versions: CatalogWeapon[]
  rolls: Roll[]
  sheets: Sheets
  onOpen: (weapon: number) => void
  onCopy: (changes: [weapon: number, rolls: Roll[]][]) => void
}

/** DIM treats every version of a weapon separately, so rolls have to be copied to each of them. */
export function Versions({ armory, versions, rolls, sheets, onOpen, onCopy }: VersionsProps) {
  const [results, setResults] = useState<Record<number, string>>({})

  const copyTo = (targets: CatalogWeapon[]) => {
    const messages: Record<number, string> = {}
    const changes = targets.flatMap(({ hash }): [number, Roll[]][] => {
      const result = copyRolls(armory, rolls, hash, sheets.get(hash) ?? [])
      const lacks = result.missing.length > 0 && `Does not have ${result.missing.join(', ')}.`
      const copied =
        result.copied > 0
          ? `Copied ${plural(result.copied, 'roll')}.`
          : !lacks && 'Already has these rolls.'
      messages[hash] = [copied, lacks].filter(Boolean).join(' ')
      return result.copied > 0 ? [[hash, result.rolls]] : []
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
              DIM matches each version separately. Copy your rolls to the ones you want to keep too.
            </Popover.Description>
            <ul className="-mx-1 max-h-80 overflow-y-auto">
              {versions.map((version) => (
                <li key={version.hash} className="flex items-center gap-2.5 px-1 py-1.5">
                  <WeaponIcon
                    icon={version.icon}
                    watermark={armory.catalog.watermarks[version.watermark ?? -1]}
                    rarity={version.rarity}
                    className="size-10"
                  />
                  <div className="min-w-0 grow">
                    <button
                      type="button"
                      onClick={() => onOpen(version.hash)}
                      className="block max-w-full truncate text-left text-small font-medium hover:text-accent-ink"
                    >
                      {version.name}
                    </button>
                    <p className="text-note text-quiet">
                      {results[version.hash] ?? describeVersion(armory, version, sheets)}
                    </p>
                  </div>
                  {rolls.length > 0 && !results[version.hash] && (
                    <Button look="outline" size="small" onClick={() => copyTo([version])}>
                      Copy
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            {rolls.length > 0 && versions.length > 1 && (
              <Button look="primary" className="mt-2" onClick={() => copyTo(versions)}>
                Copy {plural(rolls.length, 'roll')} to all {versions.length}
              </Button>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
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
