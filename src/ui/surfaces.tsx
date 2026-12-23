import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cx } from './classes.ts'

/** The soft amber light and the fine grid behind the overview pages. */
export const Backdrop = () => (
  <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
    <div className="absolute -top-40 -right-32 h-125 w-160 rounded-full bg-radial from-accent/10 to-transparent to-65% blur-3xl" />
    <div className="absolute -bottom-40 -left-40 h-96 w-140 rounded-full bg-radial from-accent/6 to-transparent to-65% blur-3xl" />
    <div className="absolute inset-0 [background-image:linear-gradient(var(--ink)_1px,transparent_1px),linear-gradient(90deg,var(--ink)_1px,transparent_1px)] [background-size:64px_64px] opacity-[0.017]" />
    {/* Keeps the soft lights from showing steps. */}
    <div className="noise absolute inset-0 opacity-[0.035] dark:opacity-[0.04]" />
  </div>
)

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  /** The heading of the page, unless there is one already. */
  heading?: 'h1' | 'h2'
  children?: ReactNode
  actions?: ReactNode
  className?: string
}

export function EmptyState(props: EmptyStateProps) {
  const { icon: Icon, title, heading: Heading = 'h2', children, actions, className } = props
  return (
    <div className={cx('flex flex-col items-center px-6 py-14 text-center', className)}>
      <span className="grid size-14 place-items-center rounded-xl border border-dashed bg-ink/4 text-quiet">
        <Icon size={26} aria-hidden />
      </span>
      <Heading className="mt-4 font-serif text-title font-bold tracking-tight text-balance">
        {title}
      </Heading>
      {children && <p className="mt-1 max-w-md text-small text-pretty text-quiet">{children}</p>}
      {actions && <div className="mt-6 flex flex-wrap justify-center gap-2.5">{actions}</div>}
    </div>
  )
}

/** A whole page for something that is not there. */
export const MissingPage = (props: EmptyStateProps) => (
  <main className="relative isolate grid min-h-dvh place-items-center px-4 py-10">
    <Backdrop />
    <EmptyState
      heading="h1"
      {...props}
      className="sheen w-full max-w-lg animate-rise shadow-float"
    />
  </main>
)

export const Kbd = ({ children, className }: { children: ReactNode; className?: string }) => (
  <kbd
    className={cx(
      'grid h-5 min-w-5 place-items-center rounded border bg-ink/5 px-1 font-sans text-[0.6875rem] leading-none text-quiet',
      className,
    )}
  >
    {children}
  </kbd>
)
