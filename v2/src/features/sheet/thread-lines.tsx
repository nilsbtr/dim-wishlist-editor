import type { Verdict } from '../../domain/roll.ts'
import { cx } from '../../ui/classes.ts'
import { drawJoint, type Joint } from './thread.ts'

export const GAP = 24

const STROKES: Record<Verdict, string> = { good: 'stroke-good', trash: 'stroke-trash' }
const FILLS: Record<Verdict, string> = { good: 'bg-good', trash: 'bg-trash' }

interface JointLinesProps {
  joint: Joint
  height: number
  verdict: Verdict
  animate?: boolean
  className?: string
}

/** The lines in the gap before a column. */
export function JointLines({ joint, height, verdict, animate, className }: JointLinesProps) {
  return (
    <svg
      width={GAP}
      height={height}
      aria-hidden
      className={cx('pointer-events-none fill-none', STROKES[verdict], className)}
      strokeWidth={2}
    >
      {drawJoint(joint, GAP).map((path, index) => (
        <path
          key={index < joint.left.length ? `left${joint.left[index]}` : `right${path}`}
          d={path}
          pathLength={1}
          className={cx(animate && 'animate-draw')}
        />
      ))}
    </svg>
  )
}

/** A straight piece of thread that fills the rest of its row. */
export function ThreadLine({ verdict, animate }: { verdict: Verdict; animate?: boolean }) {
  return (
    <span
      aria-hidden
      className={cx('h-0.5 min-w-2 grow', FILLS[verdict], animate && 'animate-grow')}
    />
  )
}
