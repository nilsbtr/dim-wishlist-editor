import type { Plug } from '../domain/dataset.ts'
import { cx } from './classes.ts'

const HOST = 'https://www.bungie.net'

export type Shade = 'off' | 'good' | 'trash'

const DISCS: Record<Shade, string> = {
  off: 'bg-disc',
  good: 'bg-good-disc',
  trash: 'bg-trash-disc',
}

const DISC_SIZES = { small: 'size-6', medium: 'size-7', large: 'size-8' }

interface PerkDiscProps {
  plug: Plug | undefined
  shade?: Shade
  /** Catalysts are square, perks are round, as in the game. */
  square?: boolean
  unlikely?: boolean
  size?: keyof typeof DISC_SIZES
  className?: string
}

export function PerkDisc(props: PerkDiscProps) {
  const { plug, shade = 'off', square, unlikely, size = 'medium', className } = props
  return (
    <span
      className={cx(
        'inline-grid shrink-0 place-items-center overflow-hidden text-note text-glyph transition-colors duration-150',
        DISC_SIZES[size],
        square ? 'rounded-sm' : 'rounded-full',
        DISCS[shade],
        unlikely && 'outline-1 outline-offset-1 outline-quiet outline-dashed',
        unlikely && shade === 'off' && 'opacity-70',
        className,
      )}
    >
      {plug?.icon ? (
        <img
          src={HOST + plug.icon}
          alt=""
          width={28}
          height={28}
          loading="lazy"
          decoding="async"
          className="size-[94%]"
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
      className={cx('relative inline-block shrink-0 overflow-hidden rounded-sm bg-disc', className)}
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
              className="absolute inset-0 size-full"
            />
          ),
      )}
    </span>
  )
}
