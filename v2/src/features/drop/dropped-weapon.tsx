import { ThumbsDown, ThumbsUp } from 'lucide-react'

import type { Verdict } from '../../domain/roll.ts'
import { cx } from '../../ui/classes.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'
import type { ComponentProps } from 'react'

interface DroppedWeaponProps extends ComponentProps<typeof WeaponIcon> {
  /** The thumb DIM puts on it, if any. */
  verdict: Verdict | undefined
}

/** A copy of the weapon as it looks in DIM. */
export function DroppedWeapon({ verdict, className, ...weapon }: DroppedWeaponProps) {
  const Thumb = verdict === 'trash' ? ThumbsDown : ThumbsUp
  return (
    <span className="relative flex shrink-0 animate-drop">
      <WeaponIcon {...weapon} className={cx('rounded-lg', className)} />
      {verdict && (
        <span
          className={cx(
            'absolute -right-2 -bottom-2 grid size-8 animate-stamp place-items-center rounded-full border-3 border-card text-ground',
            verdict === 'trash' ? 'bg-trash' : 'bg-good',
          )}
        >
          <span
            className={cx(
              'absolute inset-0 animate-burst rounded-full',
              verdict === 'trash' ? 'text-trash' : 'text-good',
            )}
          />
          <Thumb size={14} strokeWidth={2.5} aria-hidden />
        </span>
      )}
    </span>
  )
}
