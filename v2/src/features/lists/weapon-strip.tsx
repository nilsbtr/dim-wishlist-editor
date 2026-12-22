import type { Armory } from '../../domain/armory.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'

const SLOTS = 6

interface WeaponStripProps {
  armory: Armory
  /** The first weapons of a wishlist. */
  weapons: number[]
  /** How many there are in the whole wishlist. */
  total: number
}

/** The first weapons of a wishlist in one row. */
export function WeaponStrip({ armory, weapons, total }: WeaponStripProps) {
  const shown = weapons.slice(0, total > SLOTS ? SLOTS - 1 : SLOTS)
  return (
    <div className="grid max-w-84 grid-cols-6 gap-1.5">
      {shown.map((hash) => {
        const weapon = armory.weapon(hash)
        return (
          weapon && (
            <WeaponIcon
              key={hash}
              icon={weapon.icon}
              watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
              rarity={weapon.rarity}
              className="aspect-square"
            />
          )
        )
      })}
      {total > shown.length && (
        <span className="grid aspect-square place-items-center rounded-md border border-dashed text-note font-medium text-quiet tabular-nums">
          +{total - shown.length}
        </span>
      )}
    </div>
  )
}
