import { Menu } from '@base-ui/react/menu'
import { DragDropProvider } from '@dnd-kit/react'
import { isSortable, useSortable } from '@dnd-kit/react/sortable'
import {
  ArrowDown,
  ArrowUp,
  CopyPlus,
  Ellipsis,
  GripVertical,
  Plus,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TriangleAlert,
} from 'lucide-react'

import type { PerkColumn, PerkOption } from '../../domain/armory.ts'
import { chosenColumns, chosenOptions, countLines, describeRoll } from '../../domain/roll.ts'
import type { Roll } from '../../storage/db.ts'
import { Badge } from '../../ui/badge.tsx'
import { Button, buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { PerkIcon } from '../../ui/game-icon.tsx'
import { menuItemClass, popupClass } from '../../ui/popup.ts'
import { iconLook, Rank } from './board.tsx'
import { RollForm, USAGES, VerdictSwitch } from './roll-form.tsx'
import { passedMiddle, sortableKind } from './sorting.ts'
import type { RollEditor } from './use-roll-editor.ts'

/** The rolls of this weapon in the order DIM tries them. */
export function RollList({ editor }: { editor: RollEditor }) {
  const { rolls, columns, active, move, reorderPerks, startNew } = editor
  return (
    <DragDropProvider
      onDragEnd={({ operation: { source }, canceled }) => {
        if (canceled || !isSortable(source)) return
        const { initialIndex: from, index: to } = source.sortable
        if (from === to) return
        if (source.type === ROLL) move(from, to)
        const column = columns.find(({ socket }) => perkType(socket) === source.type)
        if (column && active) reorderPerks(active, column, from, to)
      }}
    >
      <ol aria-label="Rolls" className="flex flex-col gap-2">
        {rolls.map((roll, index) => (
          <RollCard key={roll.id} editor={editor} roll={roll} index={index} />
        ))}
      </ol>
      {active ? (
        <Button
          look="outline"
          className="mt-2.5 w-full justify-center border-dashed hover:border-accent-ink hover:text-accent-ink"
          onClick={startNew}
        >
          <Plus size={17} /> Add roll
        </Button>
      ) : (
        <div className="mt-2.5 rounded-lg border border-dashed border-accent-ink/70 bg-accent/7 px-4 py-4">
          <p className="font-semibold">
            {rolls.length > 0 ? `Roll ${rolls.length + 1}` : 'Your first roll'}
          </p>
          <p className="mt-0.5 text-small text-pretty text-quiet">
            Pick the perks you want. Several in one column mean that any of them is fine, an empty
            column means it does not matter.
          </p>
        </div>
      )}
    </DragDropProvider>
  )
}

const ROLL = 'roll'
const perkType = (socket: number) => `perk${socket}`

const numberClass = 'w-4 text-center text-lead font-bold'

interface RollCardProps {
  editor: RollEditor
  roll: Roll
  index: number
}

function RollCard({ editor, roll, index }: RollCardProps) {
  const { armory, weapon, columns, active, rolls, select, update } = editor
  const isActive = roll === active
  const { ref, handleRef, isDragging } = useSortable({
    id: roll.id,
    index,
    ...sortableKind(ROLL),
    collisionDetector: passedMiddle,
  })
  const number = index + 1
  const hiddenBy = editor.hidden[index]! + 1
  const missing = missingPerks(editor, roll)
  const change = (changes: Partial<Roll>, key?: string) => update(roll.id, changes, key)
  const Thumb = roll.verdict === 'good' ? ThumbsUp : ThumbsDown

  return (
    <li
      ref={ref}
      className={cx(
        'relative rounded-lg border bg-well transition-[border-color,background-color]',
        isActive && 'border-accent-ink/75',
        !isActive && !isDragging && 'hover:border-ink/30 hover:bg-ink/6',
        isDragging && 'shadow-float',
      )}
    >
      <div className="flex items-center pr-1">
        <button
          type="button"
          ref={handleRef}
          aria-label={`Move roll ${number}`}
          className="relative z-1 grid h-12 w-8 shrink-0 cursor-grab touch-none place-items-center text-quiet hover:text-ink"
        >
          <GripVertical size={17} />
        </button>
        {isActive ? (
          <div className="flex h-14 grow items-center gap-3 pr-1">
            <span className={numberClass}>{number}</span>
            <VerdictSwitch roll={roll} onChange={change} />
          </div>
        ) : (
          <button
            type="button"
            aria-label={`Roll ${number}, ${roll.verdict} ${roll.usage}: ${describeRoll(armory, weapon.hash, roll.perks)}`}
            onClick={() => select(roll.id)}
            className="flex h-12 min-w-0 grow items-center gap-3 text-left after:absolute after:inset-0 after:rounded-lg outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent-ink"
          >
            <span className={numberClass}>{number}</span>
            <Thumb size={17} className={roll.verdict === 'good' ? 'text-good' : 'text-trash'} />
            {roll.usage ? (
              <Badge tone={USAGES.includes(roll.usage) ? roll.usage : undefined}>
                {roll.usage}
              </Badge>
            ) : (
              <span className="text-small font-medium">
                {roll.verdict === 'good' ? 'Good' : 'Trash'}
              </span>
            )}
          </button>
        )}
        <RollMenu editor={editor} roll={roll} index={index} count={rolls.length} />
      </div>

      {isActive ? (
        <div className="relative flex flex-col gap-3 px-3 pb-3">
          <ChosenPerks editor={editor} roll={roll} />
          <RollForm roll={roll} onChange={change} />
        </div>
      ) : (
        <PerkLine columns={columns} roll={roll} />
      )}

      {hiddenBy > 0 && (
        <p className="flex gap-2 px-3 pb-3 text-note text-pretty text-accent-ink">
          <TriangleAlert size={15} aria-hidden className="mt-0.5 shrink-0" />
          DIM never shows this roll, because roll {hiddenBy} comes first and covers the same drops.
        </p>
      )}
      {missing.length > 0 && (
        <p className="px-3 pb-3 text-note text-pretty text-quiet">
          Also asks for {missing.join(', ')}, which this weapon does not have.
        </p>
      )}
    </li>
  )
}

function missingPerks({ armory, columns }: RollEditor, roll: Roll) {
  return chosenColumns(roll.perks).flatMap(([socket, hashes]) => {
    const known = columns.find((column) => column.socket === socket)?.options ?? []
    return hashes
      .filter((hash) => !known.some((option) => option.hashes.includes(hash)))
      .map((hash) => armory.plug(hash)?.name ?? `an unknown perk (${hash})`)
  })
}

const picksOf = (columns: PerkColumn[], roll: Roll) =>
  columns
    .map((column) => ({ column, options: chosenOptions(column, roll.perks) }))
    .filter(({ options }) => options.length > 0)

/** A closed roll in one line. */
function PerkLine({ columns, roll }: { columns: PerkColumn[]; roll: Roll }) {
  const picks = picksOf(columns, roll)
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1.5 px-3 pb-3">
      {picks.length === 0 && <span className="text-small text-quiet">Any copy</span>}
      {picks.map(({ column, options }) => (
        <span key={column.socket} className="flex -space-x-1.5">
          {options.map((option) => (
            <PerkIcon
              key={option.name}
              plug={option.plug}
              size="small"
              className="outline-2 outline-well"
              {...iconLook(column)}
            />
          ))}
        </span>
      ))}
    </div>
  )
}

/** The open roll, column by column. Alternatives can be dragged into the order of preference. */
function ChosenPerks({ editor, roll }: { editor: RollEditor; roll: Roll }) {
  const picks = picksOf(editor.columns, roll)
  const lines = countLines(roll.perks)
  if (picks.length === 0)
    return <p className="text-small text-quiet">Any copy of this weapon counts.</p>
  return (
    <div>
      <dl className="flex flex-col gap-2">
        {picks.map(({ column, options }) => (
          <div key={column.socket} className="grid grid-cols-[5.25rem_1fr] items-center gap-2">
            <dt className="text-note text-quiet">{column.label}</dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-2.5">
              {options.length === 1 ? (
                <>
                  <PerkIcon plug={options[0]!.plug} lit size="medium" {...iconLook(column)} />
                  <span className="min-w-0 truncate text-small font-medium">
                    {options[0]!.name}
                  </span>
                </>
              ) : (
                options.map((option, index) => (
                  <SortablePerk key={option.name} column={column} option={option} index={index} />
                ))
              )}
            </dd>
          </div>
        ))}
      </dl>
      {lines > 1 && (
        <p className="mt-2.5 text-note text-pretty text-quiet">
          {lines} combinations. Drag favourites to the front.
        </p>
      )}
    </div>
  )
}

interface SortablePerkProps {
  column: PerkColumn
  option: PerkOption
  index: number
}

function SortablePerk({ column, option, index }: SortablePerkProps) {
  const type = perkType(column.socket)
  const { ref } = useSortable({
    id: `${type}-${option.name}`,
    index,
    ...sortableKind(type),
  })
  return (
    <button
      type="button"
      ref={ref}
      title={option.name}
      aria-label={`${option.name}, choice ${index + 1}. Drag to reorder.`}
      className="relative flex cursor-grab touch-none rounded-full"
    >
      <PerkIcon plug={option.plug} lit size="medium" {...iconLook(column)} />
      <Rank>{index + 1}</Rank>
    </button>
  )
}

function RollMenu({ editor, roll, index, count }: RollCardProps & { count: number }) {
  const { duplicate, move, remove } = editor
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Actions for roll ${index + 1}`}
        className={buttonClass({ look: 'icon' }, 'relative')}
      >
        <Ellipsis size={18} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={2} className="z-60">
          <Menu.Popup className={cx(popupClass, 'min-w-44 py-1')}>
            <Menu.Item className={menuItemClass} onClick={() => duplicate(roll)}>
              <CopyPlus size={16} /> Duplicate
            </Menu.Item>
            <Menu.Item
              className={menuItemClass}
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
            >
              <ArrowUp size={16} /> Move up
            </Menu.Item>
            <Menu.Item
              className={menuItemClass}
              disabled={index === count - 1}
              onClick={() => move(index, index + 1)}
            >
              <ArrowDown size={16} /> Move down
            </Menu.Item>
            <Menu.Separator className="my-1 h-px bg-line" />
            <Menu.Item className={cx(menuItemClass, 'text-trash')} onClick={() => remove(roll)}>
              <Trash2 size={16} /> Delete
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
