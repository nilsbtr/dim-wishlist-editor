import { Eye } from 'lucide-react'

import { Badge } from '../../ui/badge.tsx'
import { cx } from '../../ui/classes.ts'
import { Info } from '../../ui/info.tsx'
import { VIEW_ONLY } from './words.ts'

/** Where others have the buttons to change something. */
export const ViewOnly = ({ className }: { className?: string }) => (
  <Info
    about="View only"
    text={VIEW_ONLY}
    side="top"
    className={cx('flex shrink-0 rounded-full', className)}
  >
    <Badge>
      <Eye size={14} aria-hidden />
      View only
    </Badge>
  </Info>
)
