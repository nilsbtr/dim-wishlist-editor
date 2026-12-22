import type { ComponentProps } from 'react'

import type { PerkColumn } from '../domain/armory.ts'
import type { Ammo, Element, Plug, Rarity } from '../domain/dataset.ts'
import { cx } from './classes.ts'

const HOST = 'https://www.bungie.net'

const SIZES = {
  tiny: 'size-7',
  small: 'size-8',
  medium: 'size-9',
  /** On the board it depends on the row and the column. */
  large: 'size-(--perk,2.5rem) @max-[9.5rem]/column:size-[min(var(--perk,2.25rem),2.25rem)]',
}

/** The first choice of its column, or one of the others that are fine too. */
export type Lit = 'first' | 'other' | undefined

/** How a picked perk looks. `index` is its position in the order of preference, or -1. */
export const litAt = (index: number): Lit =>
  index < 0 ? undefined : index === 0 ? 'first' : 'other'

/** Catalysts are square, perks are round, as in the game. */
export const iconLook = ({ label }: Pick<PerkColumn, 'label'>) => ({
  shape: label.startsWith('Catalyst') ? ('square' as const) : ('round' as const),
  picture: label === 'Intrinsic',
})

interface PerkIconProps {
  plug: Plug | undefined
  lit?: Lit
  shape?: 'round' | 'square'
  /** Exotic intrinsics are small pictures, all other perks are plain white symbols. */
  picture?: boolean
  unlikely?: boolean
  size?: keyof typeof SIZES
  className?: string
}

export function PerkIcon(props: PerkIconProps) {
  const { plug, lit, shape = 'round', picture, unlikely, size = 'large', className } = props
  return (
    <span
      data-lit={lit}
      className={cx(
        'perk inline-grid shrink-0 place-items-center text-small',
        SIZES[size],
        shape === 'square' ? 'rounded-md' : 'rounded-full',
        unlikely && 'outline-1 outline-offset-2 outline-quiet outline-dashed',
        className,
      )}
    >
      {plug?.icon ? (
        <img
          src={HOST + plug.icon}
          alt=""
          width={96}
          height={96}
          loading="lazy"
          decoding="async"
          draggable={false}
          className={cx(
            'size-[92%]',
            // The symbols are white, which only works on dark surfaces.
            !picture && 'brightness-0 dark:brightness-100',
          )}
        />
      ) : (
        '?'
      )}
    </span>
  )
}

/** Position in the order of preference. */
export const Rank = ({ children, className }: { children: number; className?: string }) => (
  <span
    aria-hidden
    className={cx(
      'grid h-4.5 min-w-4.5 shrink-0 place-items-center rounded-full px-1 text-[0.6875rem] leading-none font-bold tabular-nums',
      children === 1
        ? 'bg-accent text-on-accent'
        : 'bg-card text-accent-ink inset-ring inset-ring-accent/55',
      className,
    )}
  >
    {children}
  </span>
)

interface WeaponIconProps extends Omit<ComponentProps<'span'>, 'children'> {
  icon: string
  watermark: string | undefined
  rarity: Rarity
}

export function WeaponIcon({ icon, watermark, rarity, className, ...props }: WeaponIconProps) {
  return (
    <span
      {...props}
      data-tone={rarity}
      className={cx(
        'relative inline-block shrink-0 overflow-hidden rounded-md bg-well',
        'after:absolute after:inset-0 after:rounded-[inherit] after:border after:border-tone/55',
        className,
      )}
    >
      {[icon, watermark].map(
        (path) =>
          path && (
            <img
              key={path}
              src={HOST + path}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              className="absolute inset-0 size-full"
            />
          ),
      )}
    </span>
  )
}

const ELEMENTS: Record<Element, string> = {
  Kinetic: '3385a924fd3ccb92c343ade19f19a370',
  Arc: '092d066688b879c807c3b460afdd61e6',
  Solar: '2a1773e10968f2d088b97c22b22bba9e',
  Void: 'ceb2f6197dccf3958bb31cc783eb97a0',
  Stasis: '530c4c3e7981dc2aefd24fd3293482bf',
  Strand: 'b2fe51a94f3533f97079dfa0d27a4096',
}

export const ElementIcon = ({ element, className }: { element: Element; className?: string }) => (
  <img
    src={`${HOST}/common/destiny2_content/icons/DestinyDamageTypeDefinition_${ELEMENTS[element]}.png`}
    alt=""
    draggable={false}
    className={cx(
      'size-4 shrink-0 object-contain',
      // The game's symbols are made for dark surfaces.
      element === 'Kinetic' ? 'brightness-0' : 'brightness-70 saturate-130',
      'dark:brightness-100 dark:saturate-100',
      className,
    )}
  />
)

const BULLETS: Record<Ammo, number[]> = { Primary: [12], Special: [9, 15], Heavy: [6.6, 12, 17.4] }

/** The game's ammo symbol: one, two or three rounds in a box. */
export const AmmoIcon = ({ ammo, className }: { ammo: Ammo; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={cx('size-4 shrink-0 text-tone', className)}>
    <path
      d="M4.2 4.5h15.6l2.7 2.7v9.6l-2.7 2.7H4.2l-2.7-2.7V7.2z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    />
    {BULLETS[ammo].map((x) => (
      <path
        key={x}
        fill="currentColor"
        d={`M${x - 1.5} 15.8v-4.6c0-1.2.8-3 1.5-3s1.5 1.8 1.5 3v4.6z`}
      />
    ))}
  </svg>
)
