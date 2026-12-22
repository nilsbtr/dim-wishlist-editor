import { Check, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from './button.tsx'

interface DoneButtonProps {
  icon: LucideIcon
  label: string
  /** The label for a moment after it worked. */
  done: string
  look: 'primary' | 'outline'
  disabled?: boolean | undefined
  /** May fail or take a moment. The button only says so when it really worked. */
  onClick: () => void | Promise<void>
}

/** A button whose effect cannot be seen on the page, so it says itself that it worked. */
export function DoneButton({ icon, label, done, look, disabled, onClick }: DoneButtonProps) {
  const [count, setCount] = useState(0)
  const isDone = count > 0
  useEffect(() => {
    const timer = count > 0 ? setTimeout(() => setCount(0), 2500) : undefined
    return () => clearTimeout(timer)
  }, [count])
  const Icon = isDone ? Check : icon
  const run = async () => {
    await onClick()
    setCount((before) => before + 1)
  }
  return (
    <Button look={look} disabled={disabled} onClick={() => void run()}>
      <Icon size={16} aria-hidden />
      <span aria-live="polite">{isDone ? done : label}</span>
    </Button>
  )
}
