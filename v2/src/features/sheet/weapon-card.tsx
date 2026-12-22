import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { releaseName } from '../../domain/labels.ts'
import { AmmoBadge, Badge, ElementBadge, TagIcons } from '../../ui/badge.tsx'
import { buttonClass } from '../../ui/button.tsx'
import { PerkIcon, WeaponIcon } from '../../ui/game-icon.tsx'
import { Hint } from '../../ui/hint.tsx'

const SITES: [name: string, url: (weapon: number) => string][] = [
  ['light.gg', (weapon) => `https://www.light.gg/db/items/${weapon}/`],
  ['destiny.report', (weapon) => `https://destiny.report/w/${weapon}`],
]

interface WeaponCardProps {
  armory: Armory
  weapon: CatalogWeapon
  /** Actions beside the links. */
  children?: ReactNode
}

/** What the weapon is, at the top of its page. */
export function WeaponCard({ armory, weapon, children }: WeaponCardProps) {
  const { hash, name, type, rarity, element, ammo, champions, release, event, source } = weapon
  const distinction = armory.distinction(hash)
  const frame = armory.plug(armory.data.weapons[hash]!.frame)
  return (
    <header className="panel flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-3 px-3 py-2.5 max-sm:items-start max-sm:p-3.5">
      <WeaponIcon
        icon={weapon.icon}
        watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
        rarity={rarity}
        className="size-15 rounded-lg [view-transition-name:weapon] max-sm:size-16"
      />
      <div className="min-w-0 flex-1 basis-50 sm:max-lg:basis-100">
        <div className="flex min-w-0 items-baseline gap-x-3 max-sm:block">
          <h1 className="flex max-w-full shrink-0 items-center gap-2 font-serif text-name font-bold tracking-tight">
            <span className="truncate max-sm:whitespace-normal">{name}</span>
            <TagIcons tags={weapon.tags} size={18} />
          </h1>
          <p className="truncate text-small text-quiet" title={source}>
            {[type, distinction].filter(Boolean).join(' ')}
            {source && <span className="max-sm:hidden">. {source}</span>}
          </p>
        </div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          <Badge>{releaseName(release)}</Badge>
          {event && <Badge>{event}</Badge>}
          <Badge tone={rarity}>{rarity}</Badge>
          {element && <ElementBadge element={element} />}
          <AmmoBadge ammo={ammo} />
          {frame && (
            <Hint text={<span className="whitespace-pre-line">{frame.description}</span>}>
              <Badge className="min-[85rem]:hidden">{frame.name}</Badge>
            </Hint>
          )}
          {champions && (
            <Hint text={`It works against ${champions.join(' or ')} Champions without any mods.`}>
              <Badge>Stuns {champions.join(', ')}</Badge>
            </Hint>
          )}
        </div>
      </div>
      {/* Most phones are just wide enough for all three in one row. */}
      <div className="flex flex-wrap items-center gap-2 max-sm:gap-1.5 max-sm:*:gap-1 max-sm:*:px-2 max-sm:*:text-note">
        {children}
        {SITES.map(([site, url]) => (
          <a
            key={site}
            href={url(hash)}
            target="_blank"
            rel="noreferrer"
            className={buttonClass({ look: 'outline', size: 'small' })}
          >
            {site}
            <ExternalLink size={14} aria-hidden className="text-quiet max-sm:hidden" />
          </a>
        ))}
      </div>
      {frame && (
        <Hint text={<span className="whitespace-pre-line">{frame.description}</span>}>
          <div className="flex h-13 items-center gap-3 rounded-lg border bg-well pr-4 pl-2.5 max-[85rem]:hidden">
            <PerkIcon plug={frame} shape="square" picture={rarity === 'Exotic'} />
            <span className="max-w-26 text-small leading-4.5 font-medium">{frame.name}</span>
          </div>
        </Hint>
      )}
    </header>
  )
}
