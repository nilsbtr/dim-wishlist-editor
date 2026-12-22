import { type CSSProperties, useId } from 'react'

import { cx } from './classes.ts'
import { LOGO, LOGO_COLORS } from './logo-shape.ts'

const { size, corner, column } = LOGO

interface LogoProps {
  className: string
  /** Lights up one perk after the other while the part joins them, once. */
  isDrawn?: boolean
}

/** The logo. It only decorates, because the name or a label is always next to it. */
export function Logo({ className, isDrawn }: LogoProps) {
  const id = useId()
  const fill = (name: string) => `url(#${id}${name})`
  return (
    <svg viewBox={`0 0 ${size} ${size}`} aria-hidden className={cx('shrink-0', className)}>
      <defs>
        <linearGradient id={`${id}tile`} x2="0" y2="1">
          <stop stopColor={LOGO_COLORS.tile[0]} />
          <stop offset="1" stopColor={LOGO_COLORS.tile[1]} />
        </linearGradient>
        <linearGradient id={`${id}part`} x2="0" y2="1">
          <stop stopColor={LOGO_COLORS.part[0]} />
          <stop offset="1" stopColor={LOGO_COLORS.part[1]} />
        </linearGradient>
        <radialGradient id={`${id}socket`} cy="0.35" r="0.7">
          <stop stopColor={LOGO_COLORS.socket[0]} />
          <stop offset="1" stopColor={LOGO_COLORS.socket[1]} />
        </radialGradient>
        <linearGradient id={`${id}edge`} x2="0" y2="1">
          <stop stopColor="white" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={size} height={size} rx={corner} fill={fill('tile')} />
      <rect
        x="0.4"
        y="0.4"
        width={size - 0.8}
        height={size - 0.8}
        rx={corner - 0.4}
        fill="none"
        stroke={fill('edge')}
        strokeWidth="0.8"
      />
      <g fill={LOGO_COLORS.shade} fillOpacity="0.2">
        {LOGO.sockets.map(([x]) => (
          <rect
            key={x}
            x={x - column.width / 2}
            y={column.top}
            width={column.width}
            height={column.height}
            rx={column.width / 2}
          />
        ))}
      </g>
      <g className={cx(isDrawn && 'animate-wipe')}>
        <path
          d={LOGO.part}
          transform="translate(0 1.5)"
          fill={LOGO_COLORS.shade}
          fillOpacity="0.4"
        />
        <path d={LOGO.part} fill={fill('part')} />
      </g>
      {LOGO.sockets.map(([x, y], index) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={LOGO.socketRadius}
          fill={fill('socket')}
          style={{ '--late': `${index * 130}ms` } as CSSProperties}
          className={cx(
            'origin-center [transform-box:fill-box]',
            isDrawn
              ? 'animate-light [animation-delay:calc(180ms+var(--late))]'
              : 'group-hover:animate-light group-hover:[animation-delay:var(--late)]',
          )}
        />
      ))}
    </svg>
  )
}
