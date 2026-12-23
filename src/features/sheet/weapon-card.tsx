import { ChevronDown, CircleHelp, ExternalLink } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { releaseName } from '../../domain/labels.ts'
import { AmmoBadge, Badge, ElementBadge, TagBadge, TagIcons } from '../../ui/badge.tsx'
import { Button, buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { PerkIcon, WeaponIcon } from '../../ui/game-icon.tsx'
import { Info } from '../../ui/info.tsx'

const SITES: [name: string, url: (weapon: number) => string][] = [
  ['light.gg', (weapon) => `https://www.light.gg/db/items/${weapon}/`],
  ['destiny.report', (weapon) => `https://destiny.report/w/${weapon}`],
]

interface WeaponCardProps {
  armory: Armory
  weapon: CatalogWeapon
  /** Leads to the next weapon. Phones have no room for it in the bar at the top. */
  stepper: ReactNode
  /** Lies on the upper edge. */
  edge: ReactNode
  /** Actions beside the links. */
  children?: ReactNode
}

/** What the weapon is, at the top of its page. Phones only show the essentials until asked. */
export function WeaponCard({ armory, weapon, stepper, edge, children }: WeaponCardProps) {
  const { hash, name, type, rarity, element, ammo, champions, release, event, source } = weapon
  const distinction = armory.distinction(hash)
  const frame = armory.plug(armory.data.weapons[hash]!.frame)
  const [isOpen, setIsOpen] = useState(false)
  /** Everything else about it. Phones have it below, at full width. */
  const details = (
    <>
      <Badge tone={rarity} className="tight:hidden">
        {rarity}
      </Badge>
      <Badge className="tight:hidden">{releaseName(release)}</Badge>
      {event && !source?.includes(event) && <Badge className="lg:max-xl:hidden">{event}</Badge>}
      {frame && (
        <Info
          about={frame.name}
          text={frame.description}
          className="inline-flex rounded-full min-[85rem]:hidden"
        >
          <Badge>
            {frame.name}
            <Help className="tight:hidden" />
          </Badge>
        </Info>
      )}
      {champions && (
        <Info
          about="Champions"
          text={`It works against ${champions.join(' or ')} Champions without any mods.`}
          className="inline-flex rounded-full"
        >
          <Badge>
            Stuns {champions.join(', ')}
            <Help className="tight:hidden" />
          </Badge>
        </Info>
      )}
    </>
  )
  const kind = [type, distinction].filter(Boolean).join(' ')
  return (
    <header className="relative panel flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-3 px-3 py-2.5 max-sm:gap-x-2.5 tight:py-1.5">
      {edge}
      <WeaponIcon
        icon={weapon.icon}
        watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
        rarity={rarity}
        className="size-15 rounded-lg [view-transition-name:weapon] max-sm:size-12.5 tight:size-12.5"
      />
      <div className="min-w-0 flex-1 max-sm:basis-0 sm:max-lg:basis-100">
        <div className="flex min-w-0 items-baseline gap-x-3">
          <h1 className="flex max-w-full shrink-0 items-center gap-2 font-serif text-title font-bold tracking-tight sm:text-name tight:text-title tight:leading-6">
            <span className="line-clamp-2 sm:line-clamp-1">{name}</span>
            <span className="flex shrink-0 items-center gap-1 max-sm:hidden">
              <TagIcons tags={weapon.tags} size={18} canOpen />
            </span>
            {/* Too small to press. The details have them with words. */}
            <span className="flex shrink-0 items-center gap-1.5 sm:hidden">
              <TagIcons tags={weapon.tags} size={18} />
            </span>
          </h1>
          <p className="truncate text-small text-quiet max-sm:hidden">
            {kind}
            <span className="hidden tight:inline">. {releaseName(release)}</span>
            {source && (
              <span title={source} className="lg:max-xl:hidden">
                . {source}
              </span>
            )}
          </p>
        </div>
        <div className="mt-1 flex flex-wrap gap-1.5 tight:mt-0.5">
          {element && <ElementBadge element={element} />}
          <AmmoBadge ammo={ammo} />
          <span className="contents max-sm:hidden">{details}</span>
        </div>
      </div>
      <Button
        look="outline"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="h-11 sm:hidden"
        size="tight"
      >
        <span className="flex items-center gap-1 text-note">
          Details
          <ChevronDown
            size={15}
            aria-hidden
            className={cx('text-quiet transition-transform', isOpen && 'rotate-180')}
          />
        </span>
      </Button>
      {isOpen && (
        <div className="w-full sm:hidden">
          {stepper}
          <p className="mb-2 text-small text-pretty text-quiet">
            {kind}
            {source && `. ${source}`}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {details}
            {weapon.tags?.map((tag) => (
              <TagBadge key={tag} tag={tag} />
            ))}
          </div>
        </div>
      )}
      {/* Most phones are just wide enough for all three in one row. */}
      <div
        className={cx(
          'flex flex-wrap items-center gap-2 max-sm:w-full max-sm:gap-1.5 max-sm:*:h-11 max-sm:*:grow max-sm:*:justify-center max-sm:*:gap-1 max-sm:*:px-2 max-sm:*:text-note',
          !isOpen && 'max-sm:hidden',
        )}
      >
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
            <ExternalLink
              size={14}
              aria-hidden
              className="text-quiet max-sm:hidden lg:max-xl:hidden"
            />
          </a>
        ))}
      </div>
      {frame && (
        <Info
          about={frame.name}
          text={frame.description}
          className="flex h-13 items-center gap-3 rounded-lg border bg-well pr-3 pl-2.5 transition-colors hover:border-ink/30 max-[85rem]:hidden"
        >
          <PerkIcon plug={frame} shape="square" picture={rarity === 'Exotic'} />
          <span className="max-w-26 text-small leading-4.5 font-medium">{frame.name}</span>
          <Help />
        </Info>
      )}
    </header>
  )
}

/** Shows that there is more to read. */
const Help = ({ className }: { className?: string }) => (
  <CircleHelp size={13} aria-hidden className={cx('shrink-0 text-quiet', className)} />
)
