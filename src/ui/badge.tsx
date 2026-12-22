import {
  Check,
  ChevronsUp,
  Crosshair,
  Gem,
  Layers,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Wrench,
  X,
} from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import type { Ammo, CatalogWeapon, Element, WeaponTag } from '../domain/dataset.ts'
import { TAG_LABELS } from '../domain/labels.ts'
import type { Verdict } from '../domain/roll.ts'
import { cx } from './classes.ts'
import { AmmoIcon, ElementIcon } from './game-icon.tsx'
import { Hint } from './hint.tsx'
import { Info } from './info.tsx'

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

/** What a test copy says about a perk or a roll. */
export type Mark = 'good' | 'trash' | 'closest' | 'fits' | 'misses' | 'dropped'

const MARK_ICONS = {
  good: ThumbsUp,
  trash: ThumbsDown,
  closest: Crosshair,
  fits: Check,
  misses: X,
  dropped: Check,
} satisfies Record<Mark, unknown>

/**
 * Lies on the upper edge of something marked, so nothing moves when it appears. In a narrow column
 * only its symbol is left, because the words would cover the perk above.
 */
export const MarkTag = ({
  mark,
  delay = 0,
  className,
  children,
}: {
  mark: Mark
  /** When the light of the line gets there, in milliseconds. */
  delay?: number | undefined
  className?: string
  children: ReactNode
}) => {
  const Icon = MARK_ICONS[mark]
  return (
    <span
      style={{ animationDelay: `${delay}ms` }}
      className={cx(
        'absolute -top-2.5 z-3 flex h-4 animate-tag items-center gap-1 rounded-full px-1.5 text-[0.6875rem] leading-none font-semibold whitespace-nowrap @max-[12rem]/column:w-4 @max-[12rem]/column:justify-center @max-[12rem]/column:px-0',
        mark === 'misses' ? 'border border-ink/45 bg-card text-ink' : 'bg-(--mark) text-ground',
        className,
      )}
    >
      <Icon size={11} strokeWidth={3} aria-hidden className="shrink-0" />
      <span className="@max-[12rem]/column:sr-only">{children}</span>
    </span>
  )
}

/** The thumb DIM puts on a weapon. */
export const VerdictSeal = ({
  verdict,
  delay = 0,
  className,
  children,
}: {
  verdict: Verdict
  delay?: number
  className?: string
  children?: ReactNode
}) => {
  const Thumb = verdict === 'trash' ? ThumbsDown : ThumbsUp
  return (
    <span
      style={{ animationDelay: `${delay}ms` }}
      className={cx(
        'absolute -right-2 -bottom-2 grid size-8 place-items-center rounded-full border-3 border-card text-ground',
        verdict === 'trash' ? 'bg-trash' : 'bg-good',
        className,
      )}
    >
      {children}
      <Thumb size={14} strokeWidth={2.5} aria-hidden />
    </span>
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
      solid ? 'bg-ink text-ground' : 'bg-ink/9 text-ink',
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
  enhanceable: [ChevronsUp, 'Exotic'],
  holofoil: [Sparkles, 'Arc'],
  tiered: [Layers, 'Legendary'],
}

export function TagIcon({ tag, size = 14 }: { tag: WeaponTag; size?: number }) {
  const [Icon, tone] = TAG_ICONS[tag]
  return <Icon size={size} data-tone={tone} aria-hidden className="shrink-0 text-tone" />
}

interface TagIconsProps {
  tags?: CatalogWeapon['tags']
  size?: number
  /** They can be pressed to read what they mean. In a list that would be too many stops. */
  canOpen?: boolean
  /** Between other weapons only the rare tags stand out. Nearly every current one is tiered. */
  isInList?: boolean
}

/** What is special about a weapon, as small icons behind its name. */
export function TagIcons({
  tags = [],
  size = 16,
  canOpen = false,
  isInList = false,
}: TagIconsProps) {
  const shown = isInList ? tags.filter((tag) => tag !== 'tiered') : tags
  return shown.map((tag) => {
    const icon = (
      <>
        <TagIcon tag={tag} size={size} />
        <span className="sr-only">{TAG_LABELS[tag]}</span>
      </>
    )
    return canOpen ? (
      <Info key={tag} about={TAG_LABELS[tag]} text={TAG_LABELS[tag]} className="inline-flex p-0.5">
        {icon}
      </Info>
    ) : (
      <Hint key={tag} text={TAG_LABELS[tag]} side="top">
        <span className="inline-flex shrink-0">{icon}</span>
      </Hint>
    )
  })
}

/** The same with words, where there is room for them. */
export const TagBadge = ({ tag }: { tag: WeaponTag }) => (
  <Badge tone={TAG_ICONS[tag][1]}>
    <TagIcon tag={tag} />
    {TAG_LABELS[tag]}
  </Badge>
)
