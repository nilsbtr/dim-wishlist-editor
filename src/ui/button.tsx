import type { ComponentProps } from 'react'

import { cx } from './classes.ts'

const LOOKS = {
  primary: 'bg-accent font-semibold text-on-accent shadow-soft hover:brightness-110',
  outline: 'border bg-ink/4 font-medium hover:border-ink/30 hover:bg-ink/8',
  quiet: 'font-medium text-quiet hover:bg-ink/7 hover:text-ink',
  accent: 'font-semibold text-accent-ink hover:bg-ink/7',
  danger: 'bg-trash font-semibold text-ground hover:brightness-110',
  icon: 'aspect-square justify-center px-0! text-quiet pointer-coarse:aspect-auto pointer-coarse:w-10 hover:bg-ink/7 hover:text-ink',
}
const SIZES = {
  medium: 'h-10 px-4 pointer-coarse:h-11',
  small: 'h-9 px-3 pointer-coarse:h-11',
  tight: 'px-2',
}

interface Look {
  look?: keyof typeof LOOKS
  size?: keyof typeof SIZES
}

export const buttonClass = ({ look = 'quiet', size = 'medium' }: Look = {}, className?: string) =>
  cx(
    'inline-flex shrink-0 items-center gap-2 rounded-md text-small whitespace-nowrap select-none [&>svg]:shrink-0',
    'transition-[background-color,border-color,color,filter] duration-150 active:brightness-95',
    'disabled:pointer-events-none disabled:opacity-35',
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
