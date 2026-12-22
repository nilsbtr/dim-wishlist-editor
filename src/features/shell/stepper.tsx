import { ChevronDown, ChevronUp } from 'lucide-react'

import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'
import { useShortcut } from '../../ui/use-shortcut.ts'

interface StepperProps {
  /** The weapons of the table, in its order. */
  order: number[]
  weapon: number
  onStep: (weapon: number) => void
  className?: string
}

/** From one weapon to the next without going back to the table. */
export function Stepper({ order, weapon, onStep, className }: StepperProps) {
  const index = order.indexOf(weapon)
  if (index < 0 || order.length < 2) return null
  const total = order.length.toLocaleString('en')
  const steps = [
    { name: 'Previous weapon', key: 'K', next: order[index - 1], Icon: ChevronUp },
    { name: 'Next weapon', key: 'J', next: order[index + 1], Icon: ChevronDown },
  ]
  return (
    <div
      role="group"
      aria-label="Weapons of the table"
      className={cx('flex items-center', className)}
    >
      {steps.map(({ name, key, next, Icon }) => (
        <Hint key={key} text={`${name} (${key})`}>
          <Button
            look="icon"
            size="small"
            aria-label={name}
            disabled={next === undefined}
            onClick={() => next !== undefined && onStep(next)}
          >
            <Icon size={18} aria-hidden />
          </Button>
        </Hint>
      ))}
      <p className="ml-1 text-note whitespace-nowrap text-quiet tabular-nums lg:max-xl:sr-only">
        <span className="font-medium text-ink">{(index + 1).toLocaleString('en')}</span> of {total}
      </p>
    </div>
  )
}

/** J and K, as in many lists. */
export function useStepKeys(order: number[], weapon: number, onStep: (weapon: number) => void) {
  const step = (by: number) => {
    const index = order.indexOf(weapon)
    const next = index < 0 ? undefined : order[index + by]
    if (next !== undefined) onStep(next)
  }
  useShortcut('J', () => step(1))
  useShortcut('K', () => step(-1))
}
