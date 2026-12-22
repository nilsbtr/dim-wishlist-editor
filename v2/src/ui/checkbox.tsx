import { Check } from 'lucide-react'
import type { ComponentProps } from 'react'

/** The browser's own checkbox in the look of everything else that is on or off. */
export const Checkbox = (props: Omit<ComponentProps<'input'>, 'type' | 'className'>) => (
  <span className="relative grid size-5 shrink-0 place-items-center">
    <input
      type="checkbox"
      className="peer absolute inset-0 cursor-pointer appearance-none rounded-[0.3rem] border border-ink/45 bg-ink/4 transition-colors checked:border-accent checked:bg-accent hover:border-ink/70 checked:hover:border-accent"
      {...props}
    />
    <Check
      size={14}
      strokeWidth={3.25}
      aria-hidden
      className="pointer-events-none relative scale-50 text-on-accent opacity-0 transition duration-100 peer-checked:scale-100 peer-checked:opacity-100"
    />
  </span>
)
