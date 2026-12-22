import { Menu } from '@base-ui/react/menu'
import { Check, ChevronDown, Diamond } from 'lucide-react'
import { useRef, useState } from 'react'

import { CATALYST, type MasterworkChoice } from '../../domain/masterwork.ts'
import { menuPopupClass } from '../../ui/action-menu.tsx'
import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'
import { Kbd } from '../../ui/surfaces.tsx'
import { useShortcut } from '../../ui/use-shortcut.ts'
import { inColumn, statSwitchClass } from './stat-switch.ts'
import { SHORT } from './stats.tsx'
import type { RollEditor } from './use-roll-editor.ts'

const DIM_DOES_NOT_CARE = 'DIM does not look at it, so your rolls stay as they are.'

/** Counts a full masterwork, or the catalyst of an Exotic, beside the numbers that this changes. */
export function MasterworkPicker({ editor }: { editor: RollEditor }) {
  const [first] = editor.masterworks
  if (!first) return null
  return first.key === CATALYST ? (
    <CatalystSwitch editor={editor} catalyst={first} />
  ) : (
    <MasterworkMenu editor={editor} />
  )
}

const symbol = (isOn: boolean) => (
  <Diamond
    size={13}
    strokeWidth={2.5}
    aria-hidden
    className={cx(inColumn.icon, isOn ? 'fill-current' : 'opacity-70')}
  />
)

const key = <Kbd className={inColumn.key}>M</Kbd>

function CatalystSwitch({ editor, catalyst }: { editor: RollEditor; catalyst: MasterworkChoice }) {
  const { chosenMasterwork, chooseMasterwork, masterworkChanges } = editor
  const isOn = chosenMasterwork !== undefined
  const toggle = () => chooseMasterwork(isOn ? null : catalyst.key)
  useShortcut('M', toggle)
  const gains = masterworkChanges(catalyst).map(({ name, by }) => `${signed(by)} ${name}`)
  return (
    <Hint side="top" text={`With the finished catalyst: ${gains.join(', ')}. ${DIM_DOES_NOT_CARE}`}>
      <button
        type="button"
        aria-pressed={isOn}
        data-tone="Exotic"
        onClick={toggle}
        className={statSwitchClass(isOn)}
      >
        {symbol(isOn)} Catalyst {key}
      </button>
    </Hint>
  )
}

function MasterworkMenu({ editor }: { editor: RollEditor }) {
  const { masterworks, chosenMasterwork: chosen, chooseMasterwork, lookAtMasterwork } = editor
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  useShortcut('M', () => {
    // Phones have it in a drawer, and the one below the perks is hidden.
    if (trigger.current?.offsetParent) setOpen(true)
  })
  const change = (next: boolean) => {
    setOpen(next)
    if (!next) lookAtMasterwork(undefined)
  }
  return (
    <Menu.Root open={open} onOpenChange={change}>
      <Hint side="top" text={`Stats as on a copy with a full masterwork. ${DIM_DOES_NOT_CARE}`}>
        <Menu.Trigger
          ref={trigger}
          data-tone="Exotic"
          className={statSwitchClass(chosen !== undefined)}
        >
          {symbol(chosen !== undefined)}{' '}
          {chosen ? (
            <>
              <span className="sr-only">Masterwork: {chosen.name}</span>
              <span aria-hidden>{SHORT[chosen.name] ?? chosen.name}</span>
            </>
          ) : (
            'Masterwork'
          )}
          <ChevronDown size={14} aria-hidden className="-mr-0.5 shrink-0" />
          {key}
        </Menu.Trigger>
      </Hint>
      <Menu.Portal>
        <Menu.Positioner side="top" align="end" sideOffset={4} className="z-60">
          <Menu.Popup className={menuPopupClass}>
            <Menu.RadioGroup
              value={chosen?.key ?? null}
              onValueChange={(value: number | null) => chooseMasterwork(value)}
            >
              <Option value={null} onLook={() => lookAtMasterwork(null)}>
                None
              </Option>
              {masterworks.map((choice) => (
                <Option
                  key={choice.key}
                  value={choice.key}
                  onLook={() => lookAtMasterwork(choice.key)}
                  gain={gainOf(editor, choice)}
                >
                  {choice.name}
                </Option>
              ))}
            </Menu.RadioGroup>
            <Rest editor={editor} />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

function gainOf({ masterworkChanges }: RollEditor, choice: MasterworkChoice) {
  const change = masterworkChanges(choice).find(({ name }) => name === choice.name)
  return change && signed(change.by)
}

interface OptionProps {
  value: number | null
  gain?: string | undefined
  /** The stats show it before it is chosen. */
  onLook: () => void
  children: string
}

const Option = ({ value, gain, onLook, children }: OptionProps) => (
  <Menu.RadioItem
    value={value}
    closeOnClick
    onFocus={onLook}
    className="mx-1 flex min-h-9 items-center gap-2 rounded-md px-2.5 text-small outline-none select-none data-highlighted:bg-ink/8 pointer-coarse:min-h-11"
  >
    <span className="size-4">
      <Menu.RadioItemIndicator>
        <Check size={16} aria-hidden />
      </Menu.RadioItemIndicator>
    </span>
    <span className="grow">{children}</span>
    {gain && <span className="text-note text-quiet tabular-nums">{gain}</span>}
  </Menu.RadioItem>
)

/** What the other stats get, and which copy the numbers are for. */
function Rest({ editor: { weapon, masterworks, showsEnhanced } }: { editor: RollEditor }) {
  const [{ main, stats }] = masterworks as [MasterworkChoice]
  const other = stats.find(([stat, value]) => !main.includes(stat) && value > 0)?.[1]
  const isTiered = weapon.tags?.includes('tiered')
  if (!other && !isTiered) return null
  return (
    // Wraps instead of making the menu wider, which would cover the stats.
    <p className="mt-1 w-0 min-w-full border-t px-3.5 pt-2 pb-1.5 text-note text-quiet">
      {isTiered
        ? 'As on a copy of gear tier\u00A05. '
        : showsEnhanced && 'As on an enhanced copy. '}
      {other && `Other stats get +${other}.`}
    </p>
  )
}

const signed = (by: number) => (by > 0 ? `+${by}` : `\u2212${-by}`)
