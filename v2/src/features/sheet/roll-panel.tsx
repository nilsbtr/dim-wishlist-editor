import { Menu } from '@base-ui/react/menu'
import { DragDropProvider } from '@dnd-kit/react'
import { isSortable, useSortable } from '@dnd-kit/react/sortable'
import {
  ArrowDown,
  ArrowUp,
  CopyPlus,
  EllipsisVertical,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'

import type { PerkColumn, PerkOption } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import {
  chosenColumns,
  type ColumnPicks,
  countLines,
  describeRoll,
  type Perks,
  picksOf,
  titleOfPicks,
} from '../../domain/roll.ts'
import type { Roll } from '../../storage/db.ts'
import { UsageBadge, VerdictThumb } from '../../ui/badge.tsx'
import { Button, buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { iconLook, litAt, PerkIcon, Rank } from '../../ui/game-icon.tsx'
import { Notice, noticeActionClass } from '../../ui/notice.tsx'
import { menuItemClass, popupClass } from '../../ui/popup.ts'
import { Kbd } from '../../ui/surfaces.tsx'
import { RollForm, VerdictSwitch } from './roll-form.tsx'
import { passedMiddle, sortableKind } from './sorting.ts'
import type { RollEditor } from './use-roll-editor.ts'

interface RollHeadProps {
  editor: RollEditor
  /** More buttons behind the one for a new roll. */
  children?: ReactNode
  className?: string
}

/** Stays above the rolls while they scroll, so a new one is always one click away. */
export const RollHead = ({ editor, children, className }: RollHeadProps) => (
  <div className={cx('sticky top-0 z-2 flex items-center gap-2', className)}>
    <div className="min-w-0 grow">
      <h2 className="text-small font-semibold">Rolls</h2>
      <p className="truncate text-note text-quiet">
        {editor.rolls.length > 1 ? 'DIM uses the first match' : 'What DIM should look for'}
      </p>
    </div>
    {editor.rolls.length > 0 && (
      <Button
        look="outline"
        size="small"
        disabled={!editor.active}
        onClick={editor.startNew}
        className="gap-1.5 pl-2.5"
      >
        <Plus size={16} /> Add roll
        <Kbd className="-mr-1 ml-0.5 max-lg:hidden">N</Kbd>
      </Button>
    )}
    {children}
  </div>
)

/** The rolls of this weapon in the order DIM tries them. */
export function RollList({ editor }: { editor: RollEditor }) {
  const { rolls, columns, active, move, reorderPerks } = editor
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
      {!active && <NewRoll number={rolls.length + 1} />}
    </DragDropProvider>
  )
}

/** Waits for the first perk of a new roll. */
function NewRoll({ number }: { number: number }) {
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => reveal(card.current), [])
  return (
    <div
      ref={card}
      className="scroll-mt-16 scroll-mb-4 lg:scroll-mt-1 rounded-lg border border-dashed border-accent-ink/70 bg-accent/7 p-4 not-first:mt-2 [ol:empty+&]:mt-0"
    >
      <p className="font-semibold">{number > 1 ? `Roll ${number}` : 'Your first roll'}</p>
      <p className="mt-0.5 text-small text-pretty text-quiet">
        {number > 1
          ? 'Pick a perk to start it.'
          : 'Pick the perks you want. Several in one column mean that any of them is fine, an empty column means it does not matter.'}
      </p>
    </div>
  )
}

/** It may have been opened with a number key or just been added. */
function reveal(card: HTMLElement | null) {
  // Returns nothing on purpose: newer browsers answer with a promise, which an effect must not return.
  card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

const ROLL = 'roll'
const perkType = (socket: number) => `perk${socket}`

const numberClass = 'w-4 shrink-0 text-center text-lead font-bold'

interface RollCardProps {
  editor: RollEditor
  roll: Roll
  index: number
}

function RollCard({ editor, roll, index }: RollCardProps) {
  const { armory, weapon, active, rolls, select, update, test } = editor
  const isActive = roll === active
  /** It is what DIM shows for the copy that was dropped. */
  const isMatch = test.settled && test.match?.roll === roll
  const { ref, handleRef, isDragging } = useSortable({
    id: roll.id,
    index,
    ...sortableKind(ROLL),
    collisionDetector: passedMiddle,
  })
  const number = index + 1
  const change = (changes: Partial<Roll>, key?: string) => update(roll.id, changes, key)

  const card = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (isActive || isMatch) reveal(card.current)
  }, [isActive, isMatch])

  return (
    <li
      ref={(element) => {
        card.current = element
        ref(element)
      }}
      data-verdict={roll.verdict}
      className={cx(
        'relative scroll-mt-16 scroll-mb-4 lg:scroll-mt-1 rounded-lg border bg-well transition-[border-color,background-color,box-shadow]',
        isActive && 'border-accent-ink/60 shadow-[inset_2px_0_0_var(--accent)]',
        !isActive && !isDragging && 'hover:border-ink/30 hover:bg-ink/6',
        isDragging && 'shadow-float',
        isMatch && (roll.verdict === 'good' ? 'border-good!' : 'border-trash!'),
      )}
    >
      {isMatch && (
        <span
          aria-hidden
          className={cx(
            'pointer-events-none absolute inset-0 animate-burst rounded-[inherit]',
            roll.verdict === 'good' ? 'text-good' : 'text-trash',
          )}
        />
      )}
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
            className="flex h-11 min-w-0 grow items-center gap-2.5 text-left after:absolute after:inset-0 after:rounded-lg outline-none focus-visible:after:outline-2 focus-visible:after:outline-ink"
          >
            <span className={numberClass}>{number}</span>
            <VerdictThumb verdict={roll.verdict} />
            <span className="truncate text-small font-medium">{titleOf(editor, roll)}</span>
          </button>
        )}
        <RollMenu editor={editor} roll={roll} index={index} count={rolls.length} />
      </div>

      {isActive ? (
        <div className="relative flex flex-col gap-3 px-3 pb-3">
          <Problems editor={editor} roll={roll} index={index} />
          <ChosenPerks editor={editor} roll={roll} />
          <RollForm roll={roll} onChange={change} />
        </div>
      ) : (
        <>
          <PerkLine editor={editor} roll={roll} />
          <Problems editor={editor} roll={roll} index={index} />
        </>
      )}
    </li>
  )
}

function titleOf({ columns }: RollEditor, roll: Roll) {
  return titleOfPicks(picksOf(columns, roll.perks))
}

/** A closed roll in one line: the first choice of each column, and how many others are fine. */
function PerkLine({ editor, roll }: { editor: RollEditor; roll: Roll }) {
  const picks = picksOf(editor.columns, roll.perks)
  if (picks.length === 0 && !roll.usage) return null
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-3 pb-3">
      {roll.usage && <UsageBadge usage={roll.usage} />}
      {picks.map(({ column, options }) => (
        <PickSummary key={column.socket} column={column} options={options} size="tiny" />
      ))}
    </div>
  )
}

interface PickSummaryProps extends ColumnPicks {
  size?: 'tiny' | 'small'
  lit?: boolean
}

export const PickSummary = ({ column, options, size = 'small', lit }: PickSummaryProps) => (
  <span
    title={options.map(({ name }) => name).join(', ')}
    className="relative flex items-center gap-1"
  >
    <PerkIcon
      plug={options[0]!.plug}
      size={size}
      {...(lit && { lit: 'first' })}
      {...iconLook(column)}
    />
    {options.length > 1 && (
      <span className="text-note text-quiet tabular-nums">+{options.length - 1}</span>
    )}
  </span>
)

interface ProblemsProps extends RollCardProps {}

/** Why DIM would never show this roll. */
function Problems({ editor, roll, index }: ProblemsProps) {
  const { active, update, move, select, rolls } = editor
  const isActive = roll === active
  const hiddenBy = editor.hidden[index]!
  const { names, perks } = withoutMissing(editor, roll)
  const place = isActive ? undefined : 'mx-3 mb-3'
  return (
    <>
      {names.length > 0 && (
        <Notice
          look="warning"
          {...(place && { className: place })}
          actions={
            isActive && (
              <button
                type="button"
                className={noticeActionClass}
                onClick={() => update(roll.id, { perks })}
              >
                Remove {names.length === 1 ? 'it' : 'them'}
              </button>
            )
          }
        >
          {`This weapon does not have ${names.join(', ')}, so the roll never matches.`}
        </Notice>
      )}
      {hiddenBy >= 0 && (
        <Notice
          look="warning"
          {...(place && { className: place })}
          actions={
            isActive && (
              <>
                <button
                  type="button"
                  className={noticeActionClass}
                  onClick={() => move(index, hiddenBy)}
                >
                  Move it above
                </button>
                <button
                  type="button"
                  className={noticeActionClass}
                  onClick={() => select(rolls[hiddenBy]!.id)}
                >
                  Show roll {hiddenBy + 1}
                </button>
              </>
            )
          }
        >
          {`DIM never shows this roll. Roll ${hiddenBy + 1} comes first and covers the same drops.`}
        </Notice>
      )}
    </>
  )
}

/** Perks from imported lists that the weapon does not have, and the roll without them. */
function withoutMissing({ armory, columns }: RollEditor, roll: Roll) {
  const names: string[] = []
  const perks: Perks = {}
  for (const [socket, hashes] of chosenColumns(roll.perks)) {
    const known = columns.find((column) => column.socket === socket)?.options ?? []
    const kept = hashes.filter((hash) => known.some((option) => option.hashes.includes(hash)))
    if (kept.length > 0) perks[socket] = kept
    for (const hash of hashes)
      if (!kept.includes(hash)) names.push(armory.plug(hash)?.name ?? `an unknown perk (${hash})`)
  }
  return { names, perks }
}

/** The open roll, column by column. Alternatives can be dragged into the order of preference. */
function ChosenPerks({ editor, roll }: { editor: RollEditor; roll: Roll }) {
  const picks = picksOf(editor.columns, roll.perks)
  const lines = countLines(roll.perks)
  if (picks.length === 0)
    return (
      <Notice look={roll.verdict === 'trash' ? 'warning' : 'info'}>
        {roll.verdict === 'trash'
          ? 'Every copy of this weapon counts as trash, unless a roll above matches it.'
          : 'Every copy of this weapon counts as good.'}
      </Notice>
    )
  return (
    <div>
      <dl className="flex flex-col gap-2">
        {picks.map((pick) => (
          <Choices key={pick.column.socket} {...pick} />
        ))}
      </dl>
      {lines > 1 && (
        <p className="mt-2.5 text-note text-pretty text-quiet">
          <b className="font-semibold text-accent-ink">{plural(lines, 'combination')}</b>. Drag your
          favourites to the front.
        </p>
      )}
    </div>
  )
}

/** Fits into one row beside the label. */
const ROW = 5

function Choices({ column, options }: ColumnPicks) {
  const [expanded, setExpanded] = useState(false)
  const [only] = options
  const shown = expanded || options.length <= ROW ? options : options.slice(0, ROW - 1)
  const rest = options.length - shown.length
  return (
    <div
      className={cx(
        'grid grid-cols-[4.25rem_1fr] gap-2 2xl:grid-cols-[4.75rem_1fr]',
        shown.length <= ROW && 'items-center',
      )}
    >
      <dt className={cx('text-note text-quiet', shown.length > ROW && 'pt-2.25')}>
        {column.label}
      </dt>
      <dd
        className={cx(
          'flex min-w-0 items-center gap-x-1.5 gap-y-2.5 max-lg:gap-x-3 2xl:gap-x-3',
          rest === 0 && 'flex-wrap',
        )}
      >
        {options.length === 1 ? (
          <span className="flex min-w-0 items-center gap-2.5">
            <PerkIcon plug={only!.plug} lit="first" size="medium" {...iconLook(column)} />
            <span className="line-clamp-2 min-w-0 text-small leading-4.5 font-medium">
              {only!.name}
            </span>
          </span>
        ) : (
          shown.map((option, index) => (
            <SortablePerk key={option.name} column={column} option={option} index={index} />
          ))
        )}
        {options.length > ROW && (
          <button
            type="button"
            aria-label={expanded ? 'Show fewer' : `Show ${rest} more`}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed text-note font-semibold text-quiet transition-colors hover:border-ink/40 hover:text-ink"
          >
            {expanded ? <ArrowUp size={15} /> : `+${rest}`}
          </button>
        )}
      </dd>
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
  const { ref, isDragging } = useSortable({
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
      className={cx(
        'relative flex shrink-0 cursor-grab touch-none rounded-full transition-[scale]',
        isDragging && 'z-10 scale-115 cursor-grabbing shadow-float',
      )}
    >
      <PerkIcon plug={option.plug} lit={litAt(index)} size="medium" {...iconLook(column)} />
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
        className={buttonClass({ look: 'icon', size: 'small' }, 'relative')}
      >
        <EllipsisVertical size={17} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={2} className="z-60">
          <Menu.Popup className={cx(popupClass, 'min-w-48 py-1')}>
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
