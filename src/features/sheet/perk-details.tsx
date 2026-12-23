import { Drawer } from '@base-ui/react/drawer'
import { Tooltip } from '@base-ui/react/tooltip'
import { ChevronsUp, Minus, Plus } from 'lucide-react'
import { type ComponentProps, type ReactNode, useState } from 'react'

import type { PerkOption } from '../../domain/armory.ts'
import type { Plug } from '../../domain/dataset.ts'
import { enhancedBy, STATUS_LABELS } from '../../domain/labels.ts'
import { chosenOptions, isChosen } from '../../domain/roll.ts'
import type { StatChange } from '../../domain/stats.ts'
import { findNews } from '../../domain/wording.ts'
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

/** What a finger gets if a tap has nothing else to do. */
export const openPerkSheet = (perk: Payload) => sheet.openWithPayload(perk)

/** Whoever goes on with the keyboard wants to see the board again. */
export const closePerkDetails = () => details.close()

interface PerkTriggerProps
  extends Payload, Omit<ComponentProps<typeof Tooltip.Trigger>, 'handle' | 'payload'> {}

/** A button that explains its perk, to a mouse after a moment and to a finger that stays on it. */
export function PerkTrigger({ socket, option, ...props }: PerkTriggerProps) {
  const hold = useHold(() => openPerkSheet({ socket, option }))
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
        <Explanation editor={editor} socket={socket} option={option} />
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          {hasOthers && editor.canEdit ? (
            <Drawer.Close
              className={buttonClass({ look: 'outline' }, 'h-11')}
              onClick={() => editor.pick(socket, option, true)}
            >
              Only this one
            </Drawer.Close>
          ) : (
            <Drawer.Close className={buttonClass({ look: 'quiet' }, 'h-11')}>Close</Drawer.Close>
          )}
          {editor.canEdit && (
            <Drawer.Close
              render={<Button look={isPicked ? 'outline' : 'primary'} className="h-11" />}
              onClick={() => editor.pick(socket, option)}
            >
              {isPicked ? <Minus size={17} aria-hidden /> : <Plus size={17} aria-hidden />}
              {isPicked ? 'Remove from roll' : 'Add to roll'}
            </Drawer.Close>
          )}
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

const MARGIN = 8
/** What a click would do is written on the edge above the stats. */
const TAG = 32

/** How much at the end of the window has to stay free, because the stats there move with the perk. */
function measureStats() {
  const top = document.querySelector('[data-fit-below]')?.getBoundingClientRect().top
  return top ? innerHeight - top + TAG : MARGIN
}

function PerkPopup({ editor }: { editor: RollEditor }) {
  const [bottom, setBottom] = useState(MARGIN)
  return (
    <Tooltip.Root
      handle={details}
      // It may cover the rolls, so it leaves with the pointer instead of staying open under it.
      disableHoverablePopup
      onOpenChange={(isOpen) => isOpen && setBottom(measureStats())}
    >
      {({ payload }) => (
        <Tooltip.Portal>
          <Tooltip.Positioner
            side={payload ? sideOf(editor, payload.socket) : 'right'}
            align="center"
            sideOffset={8}
            collisionPadding={{ top: MARGIN, right: MARGIN, bottom, left: MARGIN }}
            className="pointer-events-none z-40"
          >
            <Tooltip.Popup className={cx(popupClass, 'max-w-80 px-4 py-3 text-small')}>
              {payload && <Explanation editor={editor} {...payload} />}
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      )}
    </Tooltip.Root>
  )
}

/**
 * What a perk does. Below that what its enhanced version does better, or only that version if the
 * player wants to see those.
 */
function Explanation({ editor, socket, option }: Payload & { editor: RollEditor }) {
  const { armory, weapon, columns, showsEnhanced, effectsOf } = editor
  const { name, plug, enhanceable } = option
  const status = STATUS_LABELS[option.status]
  const { upgrade } = armory.data.weapons[weapon.hash]!
  const column = columns.find((other) => other.socket === socket)
  const plain = effectsOf(socket, option, false)
  const enhanced = effectsOf(socket, option, true)
  const label = upgrade && column && <EnhancedLabel by={enhancedBy(upgrade, column)} />
  const isSame = !plug.enhanced?.description && JSON.stringify(plain) === JSON.stringify(enhanced)
  return (
    <>
      <p className="text-base font-semibold">{name}</p>
      {status && <p className="text-note text-quiet">{status[1]}</p>}
      {enhanceable && showsEnhanced ? (
        <>
          {label}
          <EnhancedText plug={plug} />
          <Effects effects={enhanced} />
        </>
      ) : (
        <>
          <Text>{plug.description}</Text>
          <Effects effects={plain} />
          {enhanceable && (
            <div className="mt-3 border-t pt-2.5">
              {label}
              {isSame ? (
                <Text>Text and stats stay the same.</Text>
              ) : (
                <>
                  {plug.enhanced?.description && <EnhancedText plug={plug} />}
                  <Effects effects={enhanced} />
                </>
              )}
            </div>
          )}
        </>
      )}
    </>
  )
}

const Text = ({ children }: { children: ReactNode }) => (
  <p className="mt-1.5 whitespace-pre-line text-ink/85">{children}</p>
)

const EnhancedLabel = ({ by }: { by: string }) => (
  <p className="flex items-center gap-1.5 text-note text-quiet">
    <span data-tone="Exotic" className="inline-flex items-center gap-0.5 font-semibold text-tone">
      <ChevronsUp size={15} strokeWidth={2.5} aria-hidden className="-ml-0.5" />
      Enhanced
    </span>
    {by}
  </p>
)

/** The text of the enhanced version, with what it says more than the other one. */
const EnhancedText = ({ plug: { description = '', enhanced } }: { plug: Plug }) => (
  <Text>
    {findNews(description, enhanced?.description ?? description).map(({ text, isNew }, index) =>
      isNew ? (
        <strong key={index} data-tone="Exotic" className="font-medium text-tone">
          {text}
        </strong>
      ) : (
        text
      ),
    )}
  </Text>
)

/** Compared with no perk in the column. */
function Effects({ effects }: { effects: StatChange[] }) {
  if (effects.length === 0) return null
  return (
    <ul className="mt-2.5 flex flex-wrap items-center gap-1.5">
      <li className="mr-1 text-note text-quiet">On its own</li>
      {effects.map(({ name, by, isGain }) => (
        <li
          key={name}
          className={cx(
            'rounded-md px-1.5 py-0.5 text-note font-medium tabular-nums',
            isGain ? 'bg-good/12 text-good' : 'bg-trash/12 text-trash',
          )}
        >
          {name} {by > 0 ? `+${by}` : `\u2212${-by}`}
        </li>
      ))}
    </ul>
  )
}
