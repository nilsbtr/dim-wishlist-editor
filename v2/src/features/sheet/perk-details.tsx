import { Tooltip } from '@base-ui/react/tooltip'
import type { ComponentProps } from 'react'

import type { PerkOption } from '../../domain/armory.ts'
import { STATUS_LABELS } from '../../domain/labels.ts'
import type { StatChange } from '../../domain/stats.ts'
import { cx } from '../../ui/classes.ts'
import { popupClass } from '../../ui/popup.ts'
import { shortStat } from './stats.tsx'
import type { RollEditor } from './use-roll-editor.ts'

interface Payload {
  socket: number
  option: PerkOption
}

const details = Tooltip.createHandle<Payload>()

interface PerkTriggerProps
  extends Payload, Omit<ComponentProps<typeof Tooltip.Trigger>, 'handle' | 'payload'> {}

/** A button that explains its perk after a moment. */
export const PerkTrigger = ({ socket, option, ...props }: PerkTriggerProps) => (
  <Tooltip.Trigger
    handle={details}
    payload={{ socket, option }}
    delay={450}
    closeOnClick={false}
    {...props}
  />
)

/** The one popup that all triggers share. */
export function PerkDetails({ editor }: { editor: RollEditor }) {
  return (
    // It may cover the rolls, so it leaves with the pointer instead of staying open under it.
    <Tooltip.Root handle={details} disableHoverablePopup>
      {({ payload }) => (
        <Tooltip.Portal>
          <Tooltip.Positioner
            side="right"
            align="center"
            sideOffset={8}
            className="pointer-events-none z-40"
          >
            <Tooltip.Popup className={cx(popupClass, 'max-w-80 px-4 py-3 text-small')}>
              {payload && (
                <Explanation
                  option={payload.option}
                  effects={editor.effectsOf(payload.socket, payload.option)}
                />
              )}
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      )}
    </Tooltip.Root>
  )
}

function Explanation({ option, effects }: { option: PerkOption; effects: StatChange[] }) {
  const status = STATUS_LABELS[option.status]
  return (
    <>
      <p className="text-base font-semibold">{option.name}</p>
      {status && <p className="text-note text-quiet">{status[1]}</p>}
      <p className="mt-1.5 whitespace-pre-line text-ink/85">{option.plug.description}</p>
      {effects.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {effects.map(({ name, by }) => (
            <li
              key={name}
              className={cx(
                'rounded-md px-1.5 py-0.5 text-note font-medium tabular-nums',
                by > 0 ? 'bg-good/12 text-good' : 'bg-trash/12 text-trash',
              )}
            >
              {shortStat(name)} {by > 0 ? `+${by}` : `\u2212${-by}`}
            </li>
          ))}
        </ul>
      )}
      {option.enhanceable && (
        <p data-tone="Exotic" className="mt-2.5 text-note text-tone">
          Can be enhanced. DIM treats both as the same perk.
        </p>
      )}
    </>
  )
}
