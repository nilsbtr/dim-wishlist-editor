import { CircleAlert, Info, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

import { cx } from './classes.ts'
import { reachClass } from './popup.ts'

const LOOKS = {
  /** Something went wrong. Read out at once. */
  error: [CircleAlert, 'border-trash/35 bg-trash/9 text-trash', ''],
  /** It works, but probably not as intended. */
  warning: [TriangleAlert, 'bg-ink/5 text-ink', 'text-warn'],
  info: [Info, 'bg-ink/4 text-quiet', ''],
} as const

interface NoticeProps {
  look: keyof typeof LOOKS
  children: ReactNode
  /** Buttons that solve it. */
  actions?: ReactNode
  className?: string
}

/** A problem or a remark, wherever it belongs. */
export function Notice({ look, children, actions, className }: NoticeProps) {
  const [Icon, colors, symbol] = LOOKS[look]
  return (
    <div
      role={look === 'error' ? 'alert' : undefined}
      className={cx('flex gap-2.5 rounded-md border px-3 py-2.5 text-note', colors, className)}
    >
      <Icon size={16} aria-hidden className={cx('mt-px shrink-0', symbol)} />
      <div className="min-w-0 grow">
        <div className="text-pretty">{children}</div>
        {actions && <div className="mt-1 flex flex-wrap gap-x-4">{actions}</div>}
      </div>
    </div>
  )
}

/** A small action inside a notice. */
export const noticeActionClass =
  `${reachClass} ` +
  'rounded-sm font-semibold underline decoration-current/40 underline-offset-3 hover:decoration-current'
