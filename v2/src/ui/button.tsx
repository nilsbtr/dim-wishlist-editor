import type { ComponentProps } from 'react'

import { cx } from './classes.ts'

const LOOKS = {
  primary: 'bg-ink text-ground font-semibold hover:opacity-85 px-3.5',
  outline: 'border border-line hover:bg-ink/6 px-3',
  quiet: 'hover:bg-ink/8 px-2.5',
  icon: 'hover:bg-ink/8 w-9 justify-center text-quiet hover:text-ink',
}

const SIZES = { medium: 'h-9', small: 'h-8' }

interface Look {
  look?: keyof typeof LOOKS
  size?: keyof typeof SIZES
}

export const buttonClass = ({ look = 'quiet', size = 'medium' }: Look = {}, className?: string) =>
  cx(
    'inline-flex shrink-0 items-center gap-2 rounded-md text-small whitespace-nowrap select-none',
    'transition-colors disabled:pointer-events-none disabled:opacity-40 data-popup-open:bg-ink/8',
    LOOKS[look],
    SIZES[size],
    className,
  )

export function Button({ look, size, className, ...props }: ComponentProps<'button'> & Look) {
  return (
    <button
      type="button"
      className={buttonClass({ ...(look && { look }), ...(size && { size }) }, className)}
      {...props}
    />
  )
}
