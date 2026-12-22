import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cx } from './classes.ts'

/** The soft amber light and the fine grid behind the overview pages. */
export const Backdrop = () => (
  <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
    <div className="absolute -top-40 -right-32 h-125 w-160 rounded-full bg-radial from-accent/10 to-transparent to-65% blur-3xl" />
    <div className="absolute -bottom-40 -left-40 h-96 w-140 rounded-full bg-radial from-accent/6 to-transparent to-65% blur-3xl" />
    <div className="absolute inset-0 [background-image:linear-gradient(var(--ink)_1px,transparent_1px),linear-gradient(90deg,var(--ink)_1px,transparent_1px)] [background-size:64px_64px] opacity-[0.017]" />
  </div>
)

/** The amber square with the icon of a page. */
export const Emblem = ({ icon: Icon, className }: { icon: LucideIcon; className?: string }) => (
  <span className={cx('emblem grid size-12 shrink-0 place-items-center rounded-xl', className)}>
    <Icon size={24} aria-hidden />
  </span>
)

interface StatCardProps {
  icon: LucideIcon
  tone: 'amber' | 'blue' | 'emerald'
  label: string
  /** Undefined while it is still loading. */
  value: number | undefined
  className?: string
}

export function StatCard({ icon: Icon, tone, label, value, className }: StatCardProps) {
  return (
    <div
      data-tone={tone}
      className={cx('sheen flex items-center gap-4 p-5 max-sm:p-3.5', className)}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-tone/14 text-tone max-sm:hidden">
        <Icon size={21} aria-hidden />
      </span>
      <dl className="flex min-w-0 flex-col-reverse">
        <dt className="text-small text-quiet max-sm:text-note">{label}</dt>
        <dd className="min-h-8 text-title leading-8 font-bold tabular-nums">
          {value?.toLocaleString('en')}
        </dd>
      </dl>
    </div>
  )
}

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  children?: ReactNode
  actions?: ReactNode
  className?: string
}

export function EmptyState({ icon: Icon, title, children, actions, className }: EmptyStateProps) {
  return (
    <div className={cx('flex flex-col items-center px-6 py-14 text-center', className)}>
      <span className="grid size-14 place-items-center rounded-full bg-ink/6 text-quiet">
        <Icon size={26} aria-hidden />
      </span>
      <h2 className="mt-4 text-lead font-semibold">{title}</h2>
      {children && <p className="mt-1 max-w-md text-small text-pretty text-quiet">{children}</p>}
      {actions && <div className="mt-6 flex flex-wrap justify-center gap-2.5">{actions}</div>}
    </div>
  )
}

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
