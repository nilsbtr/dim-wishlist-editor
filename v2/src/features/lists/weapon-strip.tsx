import type { Armory } from '../../domain/armory.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'

const SLOTS = 6
/** What an empty slot looks like, and the number of weapons without a picture. */
const slotClass = 'grid aspect-square place-items-center rounded-md border border-dashed'

interface WeaponStripProps {
  armory: Armory
  /** The first weapons of a wishlist. */
  weapons: number[]
  /** How many there are in the whole wishlist. */
  total: number
}

/** The first weapons of a wishlist in one row. Slots that are still free stay dashed. */
export function WeaponStrip({ armory, weapons, total }: WeaponStripProps) {
  const shown = weapons.slice(0, total > SLOTS ? SLOTS - 1 : SLOTS)
  const free = Array.from({ length: SLOTS - Math.min(total, SLOTS) }, (_, index) => `free${index}`)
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
        <span className={`${slotClass} text-note font-medium text-quiet tabular-nums`}>
          +{total - shown.length}
        </span>
      )}
      {free.map((slot) => (
        <span key={slot} aria-hidden className={`${slotClass} opacity-60`} />
      ))}
    </div>
  )
}
