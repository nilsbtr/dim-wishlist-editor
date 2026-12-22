import type { ReactNode } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon, Element } from '../../domain/dataset.ts'
import { releaseName, TAG_LABELS } from '../../domain/labels.ts'
import type { StatPreview } from '../../domain/stats.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'
import { Stats } from './stats.tsx'

const ELEMENT_TEXT: Record<Element, string> = {
  Kinetic: '',
  Arc: 'text-arc',
  Solar: 'text-solar',
  Void: 'text-void',
  Stasis: 'text-stasis',
  Strand: 'text-strand',
}

interface WeaponHeaderProps {
  armory: Armory
  weapon: CatalogWeapon
  stats: StatPreview[]
  children?: ReactNode
}

export function WeaponHeader({ armory, weapon, stats, children }: WeaponHeaderProps) {
  const { name, type, element, frame, ammo, champions, release, event, source, tags } = weapon
  const origin = [
    releaseName(release),
    event,
    ...(tags ?? []).map((tag) => TAG_LABELS[tag].toLowerCase()),
    armory.distinction(weapon.hash),
  ]
  return (
    <header className="flex flex-wrap items-start gap-x-8 gap-y-4">
      <div className="flex min-w-0 flex-[1_1_20rem] items-start gap-4">
        <WeaponIcon
          icon={weapon.icon}
          watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
          className="size-16 max-sm:size-14"
        />
        <div className="min-w-0">
          <h1 className="text-name font-semibold text-balance font-stretch-112% max-sm:text-title">
            {name}
          </h1>
          <p className="mt-1">
            {element && <span className={ELEMENT_TEXT[element]}>{element} </span>}
            {type.toLowerCase()}, {frame}
          </p>
          <p className="text-small text-quiet">
            {ammo} ammo
            {champions && `, strong against ${champions.join(' or ')} Champions`}
          </p>
          <p className="text-small text-pretty text-quiet">
            {origin.filter(Boolean).join(', ')}. {source}
          </p>
          {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
        </div>
      </div>
      <div className="min-w-0 flex-[1_1_27rem] sm:max-w-xl">
        <Stats stats={stats} />
      </div>
    </header>
  )
}
