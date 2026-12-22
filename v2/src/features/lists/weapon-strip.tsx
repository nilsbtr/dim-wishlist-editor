import type { Armory } from '../../domain/armory.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'
import { RollMark, type RollMarkProps } from '../../ui/roll-mark.tsx'

const SLOTS = 6

interface WeaponStripProps {
  armory: Armory
  /** The first weapons of a wishlist. */
  weapons: { weapon: number; roll: RollMarkProps['roll'] | undefined }[]
  /** How many there are in the whole wishlist. */
  total: number
}

/** The first weapons of a wishlist in one row, each with the shape of its first roll. */
export function WeaponStrip({ armory, weapons, total }: WeaponStripProps) {
  const shown = weapons.slice(0, total > SLOTS ? SLOTS - 1 : SLOTS)
  return (
    <div className="grid max-w-84 grid-cols-6 gap-1.5">
      {shown.map(({ weapon: hash, roll }) => {
        const weapon = armory.weapon(hash)
        return (
          weapon && (
            <span key={hash} className="flex flex-col gap-1">
              <WeaponIcon
                icon={weapon.icon}
                watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
                rarity={weapon.rarity}
                className="aspect-square"
              />
              {roll && (
                <RollMark columns={armory.columns(hash)} roll={roll} className="h-auto w-full" />
              )}
            </span>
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
