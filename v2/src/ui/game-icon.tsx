import type { Plug } from '../domain/dataset.ts'
import { cx } from './classes.ts'

const HOST = 'https://www.bungie.net'

export const artOf = (weapon: number) => `${HOST}/common/destiny2_content/screenshots/${weapon}.jpg`

const SIZES = { small: 'size-8', medium: 'size-10', large: 'size-12' }

interface PerkLampProps {
  plug: Plug | undefined
  lit?: boolean
  /** Catalysts are square, perks are round, as in the game. */
  shape?: 'round' | 'square'
  /** Exotic intrinsics are small pictures, all other perks are plain white symbols. */
  picture?: boolean
  unlikely?: boolean
  size?: keyof typeof SIZES
  className?: string
}

export function PerkLamp(props: PerkLampProps) {
  const { plug, lit, shape = 'round', picture, unlikely, size = 'large', className } = props
  return (
    <span
      data-lit={lit || undefined}
      className={cx(
        'lamp inline-grid shrink-0 place-items-center text-small',
        SIZES[size],
        shape === 'square' ? 'rounded-md' : 'rounded-full',
        unlikely && 'outline-1 outline-offset-4 outline-quiet outline-dashed',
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
            // The symbols are white. They turn dark wherever their background is bright.
            !picture && (lit ? 'dark:brightness-0' : 'brightness-0 dark:brightness-100'),
          )}
        />
      ) : (
        '?'
      )}
    </span>
  )
}

interface WeaponIconProps {
  icon: string
  watermark: string | undefined
  className?: string
}

export function WeaponIcon({ icon, watermark, className }: WeaponIconProps) {
  return (
    <span
      className={cx('relative inline-block shrink-0 overflow-hidden rounded-md bg-disc', className)}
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
