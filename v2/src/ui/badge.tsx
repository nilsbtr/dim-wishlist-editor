import { Gem, Sparkles, ThumbsDown, ThumbsUp, Wrench } from 'lucide-react'
import type { ComponentProps } from 'react'

import type { Ammo, CatalogWeapon, Element, WeaponTag } from '../domain/dataset.ts'
import { TAG_LABELS } from '../domain/labels.ts'
import type { Verdict } from '../domain/roll.ts'
import { cx } from './classes.ts'
import { AmmoIcon, ElementIcon } from './game-icon.tsx'
import { Hint } from './hint.tsx'

interface BadgeProps extends ComponentProps<'span'> {
  /** A game term with its own color, such as an element or a rarity. Others stay neutral. */
  tone?: string | undefined
}

export function Badge({ tone, className, ...props }: BadgeProps) {
  return (
    <span
      data-tone={tone}
      className={cx(
        'toned inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-note font-medium whitespace-nowrap',
        className,
      )}
      {...props}
    />
  )
}

export const USAGES = ['PvE', 'PvP']

/** What a roll is for. PvE and PvP have a color, own words stay neutral. */
export const UsageBadge = ({ usage }: { usage: string }) => (
  <Badge tone={USAGES.includes(usage) ? usage : undefined} className="max-w-40">
    <span className="truncate">{usage}</span>
  </Badge>
)

export function VerdictThumb({ verdict, size = 16 }: { verdict: Verdict; size?: number }) {
  const Thumb = verdict === 'good' ? ThumbsUp : ThumbsDown
  return (
    <Thumb
      size={size}
      aria-hidden
      className={cx('shrink-0', verdict === 'good' ? 'text-good' : 'text-trash')}
    />
  )
}

/** How many there are. Solid only where it calls for attention, such as active filters. */
export const Count = ({
  solid,
  className,
  ...props
}: ComponentProps<'span'> & { solid?: boolean }) => (
  <span
    className={cx(
      'inline-grid h-5.5 min-w-5.5 shrink-0 place-items-center rounded-full px-1.5 text-note leading-none font-semibold tabular-nums',
      solid ? 'bg-accent text-on-accent' : 'bg-accent/14 text-accent-ink',
      className,
    )}
    {...props}
  />
)

export const ElementBadge = ({ element }: { element: Element }) => (
  <Badge tone={element}>
    <ElementIcon element={element} className="size-3.5" />
    {element}
  </Badge>
)

export const AmmoBadge = ({ ammo }: { ammo: Ammo }) => (
  <Badge tone={ammo}>
    <AmmoIcon ammo={ammo} />
    {ammo}
  </Badge>
)

const TAG_ICONS: Record<WeaponTag, [icon: typeof Gem, tone: string]> = {
  adept: [Gem, 'Exotic'],
  craftable: [Wrench, 'Solar'],
  reshapeable: [Wrench, 'Solar'],
  holofoil: [Sparkles, 'Arc'],
}

/** What is special about a weapon, as small icons behind its name. */
export function TagIcons({
  tags = [],
  size = 16,
}: {
  tags?: CatalogWeapon['tags']
  size?: number
}) {
  return tags.map((tag) => {
    const [Icon, tone] = TAG_ICONS[tag]
    return (
      <Hint key={tag} text={TAG_LABELS[tag]} side="top">
        <span data-tone={tone} className="inline-flex shrink-0 text-tone">
          <Icon size={size} aria-hidden />
          <span className="sr-only">{TAG_LABELS[tag]}</span>
        </span>
      </Hint>
    )
  })
}
