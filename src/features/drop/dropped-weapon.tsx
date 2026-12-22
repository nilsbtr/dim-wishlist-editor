import type { ComponentProps } from 'react'

import type { Verdict } from '../../domain/roll.ts'
import { VerdictSeal } from '../../ui/badge.tsx'
import { cx } from '../../ui/classes.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'

interface DroppedWeaponProps extends ComponentProps<typeof WeaponIcon> {
  /** The thumb DIM puts on it, if any. */
  verdict: Verdict | undefined
  /** How long the light takes to get there, in milliseconds. */
  delay?: number
}

/** A copy of the weapon as it looks in DIM. */
export const DroppedWeapon = ({ verdict, delay = 0, className, ...weapon }: DroppedWeaponProps) => (
  <span className="relative flex shrink-0 animate-drop">
    <WeaponIcon {...weapon} className={cx('rounded-lg', className)} />
    {verdict && (
      <VerdictSeal verdict={verdict} delay={delay} className="animate-stamp">
        <span
          style={{ animationDelay: `${delay}ms` }}
          className={cx(
            'absolute inset-0 animate-burst rounded-full',
            verdict === 'trash' ? 'text-trash' : 'text-good',
          )}
        />
      </VerdictSeal>
    )}
  </span>
)
