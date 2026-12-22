import { Drawer } from '@base-ui/react/drawer'
import { Tooltip } from '@base-ui/react/tooltip'
import { Minus, Plus } from 'lucide-react'
import type { ComponentProps } from 'react'

import type { PerkOption } from '../../domain/armory.ts'
import { STATUS_LABELS } from '../../domain/labels.ts'
import { chosenOptions, isChosen } from '../../domain/roll.ts'
import type { StatChange } from '../../domain/stats.ts'
import { BottomSheet } from '../../ui/bottom-sheet.tsx'
import { Button, buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { PerkIcon } from '../../ui/game-icon.tsx'
import { popupClass } from '../../ui/popup.ts'
import { useHold } from '../../ui/use-hold.ts'
import type { RollEditor } from './use-roll-editor.ts'

interface Payload {
  socket: number
  option: PerkOption
}

const details = Tooltip.createHandle<Payload>()
const sheet = Drawer.createHandle<Payload>()

/** Whoever goes on with the keyboard wants to see the board again. */
export const closePerkDetails = () => details.close()

interface PerkTriggerProps
  extends Payload, Omit<ComponentProps<typeof Tooltip.Trigger>, 'handle' | 'payload'> {}

/** A button that explains its perk, to a mouse after a moment and to a finger that stays on it. */
export function PerkTrigger({ socket, option, ...props }: PerkTriggerProps) {
  const hold = useHold(() => sheet.openWithPayload({ socket, option }))
  return (
    <Tooltip.Trigger
      handle={details}
      payload={{ socket, option }}
      delay={450}
      {...hold}
      {...props}
    />
  )
}

/** The popup and the sheet that all triggers share. */
export const PerkDetails = ({ editor }: { editor: RollEditor }) => (
  <>
    <PerkPopup editor={editor} />
    <Drawer.Root handle={sheet}>
      {({ payload }) => (
        <BottomSheet label="About this perk" className="pt-4">
          {payload && <PerkSheet editor={editor} {...payload} />}
        </BottomSheet>
      )}
    </Drawer.Root>
  </>
)

/** What a finger gets instead of the popup, with room to act on it. */
function PerkSheet({ editor, socket, option }: Payload & { editor: RollEditor }) {
  const { perks, columns } = editor
  const isPicked = isChosen(perks, socket, option)
  const column = columns.find((other) => other.socket === socket)
  const hasOthers = column && chosenOptions(column, perks).some((other) => other !== option)
  return (
    <div data-verdict={editor.active?.verdict} className="flex items-start gap-3.5">
      <PerkIcon plug={option.plug} lit={isPicked ? 'first' : undefined} className="mt-0.5" />
      <div className="min-w-0 grow text-small">
        <Explanation option={option} effects={editor.effectsOf(socket, option)} />
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          {hasOthers ? (
            <Drawer.Close
              className={buttonClass({ look: 'outline' }, 'h-11')}
              onClick={() => editor.pick(socket, option, true)}
            >
              Only this one
            </Drawer.Close>
          ) : (
            <Drawer.Close className={buttonClass({ look: 'quiet' }, 'h-11')}>Close</Drawer.Close>
          )}
          <Drawer.Close
            render={<Button look={isPicked ? 'outline' : 'primary'} className="h-11" />}
            onClick={() => editor.pick(socket, option)}
          >
            {isPicked ? <Minus size={17} aria-hidden /> : <Plus size={17} aria-hidden />}
            {isPicked ? 'Remove from roll' : 'Add to roll'}
          </Drawer.Close>
        </div>
      </div>
    </div>
  )
}

/** Never over the next traits, because those are what players compare while they read. */
const sideOf = ({ columns }: RollEditor, socket: number) => {
  const next = columns[columns.findIndex((column) => column.socket === socket) + 1]
  return next?.label.startsWith('Trait') ? 'left' : 'right'
}

function PerkPopup({ editor }: { editor: RollEditor }) {
  return (
    // It may cover the rolls, so it leaves with the pointer instead of staying open under it.
    <Tooltip.Root handle={details} disableHoverablePopup>
      {({ payload }) => (
        <Tooltip.Portal>
          <Tooltip.Positioner
            side={payload ? sideOf(editor, payload.socket) : 'right'}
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
        <ul className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <li className="mr-1 text-note text-quiet">On its own</li>
          {effects.map(({ name, by }) => (
            <li
              key={name}
              className={cx(
                'rounded-md px-1.5 py-0.5 text-note font-medium tabular-nums',
                by > 0 ? 'bg-good/12 text-good' : 'bg-trash/12 text-trash',
              )}
            >
              {name} {by > 0 ? `+${by}` : `\u2212${-by}`}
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
