import { STEP, threadClass } from './trace.tsx'

/** Four perks as on a board, and the way through them. */
const POINTS = [
  [8, 14],
  [40, 38],
  [72, 8],
  [104, 26],
] as const
const PATH = 'M8 14h10q6 0 6 6v12q0 6 6 6h20q6 0 6-6V14q0-6 6-6h20q6 0 6 6v6q0 6 6 6h10'

/** Shown while the weapon data loads. It waits a moment, so a quick start does not flicker. */
export const Loading = () => (
  <div role="status" aria-label="Loading" className="grid h-dvh place-items-center">
    <span aria-hidden className="relative h-12 w-28 animate-appear [animation-delay:400ms]">
      <svg viewBox="0 0 112 48" className={`${threadClass} text-accent-line`}>
        <path d={PATH} className="fill-none stroke-line" strokeWidth={2} />
        <path
          d={PATH}
          pathLength={1}
          strokeWidth={2}
          className="animate-seek fill-none stroke-current [stroke-dasharray:1]"
        />
        {POINTS.map(([x, y], index) => (
          <circle
            key={x}
            cx={x}
            cy={y}
            r={5}
            strokeWidth={2}
            className="animate-reach fill-ground stroke-line"
            style={{ animationDelay: `${400 + index * STEP * 5}ms` }}
          />
        ))}
      </svg>
    </span>
  </div>
)
