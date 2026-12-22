import type { ComponentProps } from 'react'

import { cx } from './classes.ts'

const LOOKS = {
  primary: 'bg-light text-on-light font-semibold hover:brightness-110',
  outline: 'border border-line hover:border-light hover:bg-light/10',
  quiet: 'text-quiet hover:bg-ink/8 hover:text-ink',
  icon: 'aspect-square justify-center px-0! text-quiet hover:bg-ink/8 hover:text-ink',
}
const SIZES = { medium: 'h-10 px-4', small: 'h-9 px-3' }

interface Look {
  look?: keyof typeof LOOKS
  size?: keyof typeof SIZES
}

export const buttonClass = ({ look = 'quiet', size = 'medium' }: Look = {}, className?: string) =>
  cx(
    'inline-flex shrink-0 items-center gap-2 rounded-md text-small whitespace-nowrap select-none',
    'transition-colors disabled:pointer-events-none disabled:opacity-35',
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
