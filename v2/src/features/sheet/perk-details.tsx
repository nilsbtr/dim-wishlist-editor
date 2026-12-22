import { Tooltip } from '@base-ui/react/tooltip'
import type { ComponentProps } from 'react'

import type { PerkOption } from '../../domain/armory.ts'
import { STATUS_LABELS } from '../../domain/labels.ts'
import { cx } from '../../ui/classes.ts'
import { popupClass } from '../../ui/popup.ts'

const details = Tooltip.createHandle<PerkOption>()

interface PerkTriggerProps extends Omit<
  ComponentProps<typeof Tooltip.Trigger>,
  'handle' | 'payload'
> {
  option: PerkOption
}

/** A button that explains its perk after a moment. */
export const PerkTrigger = ({ option, ...props }: PerkTriggerProps) => (
  <Tooltip.Trigger handle={details} payload={option} delay={450} closeOnClick={false} {...props} />
)

/** The one popup that all triggers share. */
export function PerkDetails() {
  return (
    // It may cover the rolls, so it leaves with the pointer instead of staying open under it.
    <Tooltip.Root handle={details} disableHoverablePopup>
      {({ payload: option }) => (
        <Tooltip.Portal>
          <Tooltip.Positioner
            side="right"
            align="center"
            sideOffset={8}
            className="pointer-events-none z-40"
          >
            <Tooltip.Popup className={cx(popupClass, 'max-w-80 px-4 py-3 text-small')}>
              {option && (
                <>
                  <p className="text-base font-semibold">{option.name}</p>
                  {STATUS_LABELS[option.status] && (
                    <p className="text-note text-quiet">{STATUS_LABELS[option.status]![1]}</p>
                  )}
                  <p className="mt-1.5 whitespace-pre-line text-ink/85">
                    {option.plug.description}
                  </p>
                  {option.enhanceable && (
                    <p data-tone="Exotic" className="mt-2 text-note text-tone">
                      Can be enhanced. DIM treats both as the same perk.
                    </p>
                  )}
                </>
              )}
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      )}
    </Tooltip.Root>
  )
}
