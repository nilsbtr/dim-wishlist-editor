import { Accessibility } from '@dnd-kit/dom'
import { DragDropProvider } from '@dnd-kit/react'
import { isSortable, useSortable } from '@dnd-kit/react/sortable'
import { ArrowDown, ArrowUp, ChevronUp, CopyPlus, GripVertical, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import type { PerkColumn, PerkOption } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import { isForAll } from '../../domain/roll-filter.ts'
import {
  chosenColumns,
  type ColumnPicks,
  countLines,
  describeRoll,
  isSameRoll,
  type Perks,
  picksOf,
  titleOf,
} from '../../domain/roll.ts'
import type { Roll } from '../../storage/db.ts'
import { Action, ActionMenu } from '../../ui/action-menu.tsx'
import { MarkTag, UsageBadge, VerdictThumb } from '../../ui/badge.tsx'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { iconLook, litAt, PerkIcon, Rank } from '../../ui/game-icon.tsx'
import { Hint } from '../../ui/hint.tsx'
import { Notice, noticeActionClass } from '../../ui/notice.tsx'
import { scrollTo } from '../../ui/scroll.ts'
import { Kbd } from '../../ui/surfaces.tsx'
import { arrivalOf } from '../drop/marks.ts'
import { ViewOnly } from '../share/view-only.tsx'
import { RollForm, VerdictSwitch } from './roll-form.tsx'
import { announce, passedMiddle, sortableKind } from './sorting.ts'
import type { RollEditor } from './use-roll-editor.ts'

interface RollHeadProps {
  editor: RollEditor
  className?: string
}

/** Above the rolls, so a new one is always one click away. */
export const RollHead = ({ editor, className }: RollHeadProps) => (
  <div className={cx('flex items-center gap-2', className)}>
    <div className="min-w-0 grow">
      <h2 className="text-small font-semibold max-lg:sr-only">Rolls</h2>
      <p className="truncate text-note text-quiet">
        {editor.rolls.length > 1 ? 'The first match counts' : 'What DIM should look for'}
      </p>
    </div>
    {!editor.canEdit && <ViewOnly />}
    {editor.canEdit && editor.rolls.length > 0 && (
      <Button
        look="outline"
        size="small"
        disabled={!editor.active}
        onClick={editor.startNew}
        className="gap-1.5 pl-2.5 pointer-coarse:h-11"
      >
        <Plus size={16} /> Add roll
        <Kbd className="-mr-1 ml-0.5 max-lg:hidden">N</Kbd>
      </Button>
    )}
  </div>
)

/** The card of the open roll, or the one that waits for a new roll. */
const openCard = () =>
  [...document.querySelectorAll<HTMLElement>('[data-open-roll]')].find((card) =>
    // The drawer of small screens and the panel of large ones have one each.
    card.checkVisibility(),
  ) ?? null

export const notesField = () => openCard()?.querySelector('textarea') ?? null

/** The button that was used is often gone afterwards. The keyboard then goes on at the open roll. */
export function keepFocus() {
  const { activeElement } = document
  if (!activeElement || activeElement === document.body || activeElement.matches(':disabled'))
    openCard()?.focus({ preventScroll: true })
}

/** The rolls of this weapon in the order DIM tries them. */
export function RollList({ editor }: { editor: RollEditor }) {
  const { rolls, columns, active, move, reorderPerks, setSorting } = editor
  const opened = useRef(active?.id)
  useEffect(() => {
    if (opened.current === active?.id) return
    opened.current = active?.id
    keepFocus()
  }, [active?.id])
  return (
    <DragDropProvider
      plugins={(defaults) => [
        ...defaults.filter((plugin) => plugin !== Accessibility),
        Accessibility.configure(announce),
      ]}
      onDragStart={() => setSorting(true)}
      onDragEnd={({ operation: { source }, canceled }) => {
        setSorting(false)
        if (canceled || !isSortable(source)) return
        const { initialIndex: from, index: to } = source.sortable
        if (from === to) return
        const roll = rolls[from]
        if (source.type === ROLL && roll) move(roll, to)
        const column = columns.find(({ socket }) => perkType(socket) === source.type)
        if (column && active) reorderPerks(active, column, from, to)
      }}
    >
      <ol aria-label="Rolls" className="flex flex-col gap-2">
        {rolls.map((roll, index) => (
          <RollCard key={roll.id} editor={editor} roll={roll} index={index} />
        ))}
      </ol>
      {!active &&
        (editor.canEdit ? (
          <NewRoll number={rolls.length + 1} isEmptied={editor.isEmptied} />
        ) : (
          <p className="rounded-lg border border-dashed p-4 text-small text-quiet">
            Nobody has added a roll for this weapon yet.
          </p>
        ))}
    </DragDropProvider>
  )
}

/** Waits for the first perk of a new roll. */
function NewRoll({ number, isEmptied }: { number: number; isEmptied: boolean }) {
  const isFirst = number === 1
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => scrollTo(card.current, 'nearest'), [])
  return (
    <div
      ref={card}
      data-open-roll
      tabIndex={-1}
      className="scroll-mt-22 scroll-mb-4 lg:scroll-mt-3 rounded-lg border border-dashed border-accent-ink/70 bg-accent/7 p-4 not-first:mt-2 [ol:empty+&]:mt-0"
    >
      <p className="font-semibold">
        {!isFirst ? `Roll ${number}` : isEmptied ? 'No rolls left' : 'Your first roll'}
      </p>
      <p className="mt-0.5 text-small text-pretty text-quiet">
        {isFirst && !isEmptied
          ? 'Pick the perks you want. Several in one column mean that any of them is fine, an empty column means it does not matter.'
          : `Pick a perk to start ${isFirst ? 'a new one' : 'it'}.`}
      </p>
    </div>
  )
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
  const { armory, weapon, active, compared, rolls, select, setCompared, update, test } = editor
  const { canEdit } = editor
  const isActive = roll === active
  /** It is what DIM shows for the copy that was dropped. */
  const isMatch = test.settled && test.match?.roll === roll
  const { closest } = test
  const isClosest = test.settled && !test.match && closest?.entry.roll === roll && closest.fits > 0
  const mark = isMatch ? roll.verdict : isClosest ? 'closest' : undefined
  const { ref, handleRef, isDragging } = useSortable({
    id: roll.id,
    index,
    data: { name: `roll ${index + 1}` },
    disabled: !canEdit,
    ...sortableKind(ROLL),
    collisionDetector: passedMiddle,
  })
  const number = index + 1
  const arrival = arrivalOf(editor.columns)
  const change = (changes: Partial<Roll>, key?: string) => update(roll.id, changes, key)

  const card = useRef<HTMLLIElement>(null)
  useEffect(() => {
    // It may have been opened with a number key or just been added.
    if (isActive || mark) scrollTo(card.current, 'nearest')
  }, [isActive, mark])

  return (
    <li
      ref={(element) => {
        card.current = element
        // It would make a button of every card without a handle.
        ref(canEdit ? element : null)
      }}
      data-verdict={roll.verdict}
      data-mark={mark}
      data-open-roll={isActive || undefined}
      data-compared-roll={roll === compared || undefined}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') setCompared(roll.id)
      }}
      onPointerLeave={() => setCompared(undefined)}
      tabIndex={-1}
      style={{ transitionDelay: mark && `${arrival}ms` }}
      className={cx(
        'relative scroll-mt-3 scroll-mb-4 max-lg:scroll-mt-22 rounded-lg border bg-well transition-[border-color,background-color,box-shadow]',
        isActive && 'border-accent-ink/60 bg-card',
        !isActive && !isDragging && 'hover:border-ink/30 hover:bg-ink/6',
        isDragging && 'shadow-float',
        mark && 'border-(--mark)!',
      )}
    >
      {mark && (
        <MarkTag mark={mark} delay={arrival} className="left-3">
          {isMatch ? 'Decides' : 'Closest'}
        </MarkTag>
      )}
      {isMatch && (
        <span
          aria-hidden
          style={{ animationDelay: `${arrival}ms` }}
          className={cx(
            'pointer-events-none absolute inset-0 animate-burst rounded-[inherit]',
            roll.verdict === 'good' ? 'text-good' : 'text-trash',
          )}
        />
      )}
      <div data-number className={cx('flex items-center pr-1', !canEdit && 'pl-3')}>
        {canEdit && (
          <button
            type="button"
            ref={handleRef}
            aria-label={`Move roll ${number}`}
            className="relative z-1 grid h-12 w-8 shrink-0 cursor-grab touch-none place-items-center text-quiet hover:text-ink pointer-coarse:w-11"
          >
            <GripVertical size={17} />
          </button>
        )}
        {isActive ? (
          <div className="flex h-14 grow items-center gap-3 pr-1">
            <span className={numberClass}>{number}</span>
            {canEdit ? <VerdictSwitch roll={roll} onChange={change} /> : <Judged roll={roll} />}
          </div>
        ) : (
          <button
            type="button"
            aria-label={`Roll ${[number, roll.verdict, roll.usage].filter(Boolean).join(', ')}: ${describeRoll(armory, weapon.hash, roll.perks)}`}
            onClick={() => select(roll.id)}
            onFocus={({ currentTarget }) => {
              if (currentTarget.matches(':focus-visible')) setCompared(roll.id)
            }}
            onBlur={() => setCompared(undefined)}
            className="flex h-11 min-w-0 grow items-center gap-2.5 text-left after:absolute after:inset-0 after:rounded-lg outline-none focus-visible:after:outline-2 focus-visible:after:outline-ink"
          >
            <span className={numberClass}>{number}</span>
            <VerdictThumb verdict={roll.verdict} />
            <span className="truncate text-small font-medium">
              {titleOf(editor.columns, roll.perks)}
            </span>
          </button>
        )}
        {canEdit && <RollMenu editor={editor} roll={roll} index={index} count={rolls.length} />}
      </div>

      {isActive ? (
        <div className="relative flex flex-col gap-3 px-3 pb-3">
          <Problems editor={editor} roll={roll} index={index} />
          <ChosenPerks editor={editor} roll={roll} index={index} />
          {canEdit ? (
            <RollForm roll={roll} onChange={change} />
          ) : (
            roll.notes && (
              <p className="text-small break-words whitespace-pre-line text-quiet">{roll.notes}</p>
            )
          )}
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

/** What the open roll is for, for somebody who cannot change it. */
const Judged = ({ roll }: { roll: Roll }) => (
  <>
    <span className="flex items-center gap-2 text-small font-medium">
      <VerdictThumb verdict={roll.verdict} />
      {roll.verdict === 'good' ? 'Good' : 'Trash'}
    </span>
    {roll.usage && <UsageBadge usage={roll.usage} />}
  </>
)

/** A closed roll in one line: the first choice of each column, and how many others are fine. */
function PerkLine({ editor, roll }: { editor: RollEditor; roll: Roll }) {
  const picks = picksOf(editor.columns, roll.perks)
  if (picks.length === 0 && !roll.usage) return null
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-3 pb-3">
      {roll.usage && <UsageBadge usage={roll.usage} />}
      {picks.map(({ column, options }) => (
        <PickSummary key={column.socket} column={column} options={options} />
      ))}
    </div>
  )
}

const PickSummary = ({ column, options }: ColumnPicks) => (
  <span className="relative flex items-center gap-1">
    <PerkIcon plug={options[0]!.plug} size="tiny" {...iconLook(column)} />
    {options.length > 1 && (
      <span className="text-note text-quiet tabular-nums">+{options.length - 1}</span>
    )}
  </span>
)

interface ProblemsProps extends RollCardProps {}

/** Why DIM would never show this roll. */
function Problems({ editor, roll, index }: ProblemsProps) {
  const { active, update, remove, move, select, rolls, canEdit } = editor
  const isActive = roll === active
  const canRepair = isActive && canEdit
  const hiddenBy = editor.problems[index]?.coveredBy
  const isCopy = hiddenBy !== undefined && isSameRoll(roll, rolls[hiddenBy]!)
  const { names, perks } = withoutMissing(editor, roll)
  /** Without them it would suddenly mark every copy. */
  const isAllMissing = isForAll({ perks })
  const place = isActive ? undefined : 'mx-3 mb-3'
  return (
    <>
      {names.length > 0 && (
        <Notice
          look="warning"
          {...(place && { className: place })}
          actions={
            canRepair && (
              <button
                type="button"
                className={noticeActionClass}
                onClick={() => (isAllMissing ? remove(roll) : update(roll.id, { perks }))}
              >
                {isAllMissing ? 'Delete roll' : names.length === 1 ? 'Remove it' : 'Remove them'}
              </button>
            )
          }
        >
          {`This weapon does not have ${names.join(', ')}, so the roll never matches.${canRepair && isAllMissing ? ' Pick other perks, or delete it.' : ''}`}
        </Notice>
      )}
      {hiddenBy !== undefined && (
        <Notice
          look={isCopy ? 'info' : 'warning'}
          {...(place && { className: place })}
          actions={
            isActive && (
              <>
                {/* Then the other one would be the copy. */}
                {!isCopy && canEdit && (
                  <button
                    type="button"
                    className={noticeActionClass}
                    onClick={() => move(roll, hiddenBy)}
                  >
                    Move it above
                  </button>
                )}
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
          {isCopy
            ? `Same perks as roll ${hiddenBy + 1}. DIM only shows this one once a perk is different.`
            : `DIM never shows this roll. Roll ${hiddenBy + 1} comes first and covers the same drops.`}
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
function ChosenPerks({ editor, roll, index }: RollCardProps) {
  const picks = picksOf(editor.columns, roll.perks)
  const lines = countLines(roll.perks)
  // Of a roll with only unknown perks, `Problems` tells what is wrong.
  if (picks.length === 0 && !isForAll(roll)) return null
  if (picks.length === 0)
    return (
      <Notice look="warning">
        Without a perk, DIM marks every copy of this weapon as {roll.verdict}
        {index > 0 && ', unless a roll above matches it'}.
      </Notice>
    )
  return (
    <div>
      <dl className="flex flex-col gap-2">
        {picks.map((pick) => (
          <Choices key={pick.column.socket} {...pick} canEdit={editor.canEdit} />
        ))}
      </dl>
      {lines > 1 && (
        <p className="mt-2.5 text-note text-pretty text-quiet">
          <b className="font-semibold text-ink">{plural(lines, 'combination')}</b>
          {editor.canEdit && !editor.knowsOrder && '. Drag your favorites to the front.'}
        </p>
      )}
    </div>
  )
}

/** Fits into one row beside the label. */
const ROW = 5

function Choices({ column, options, canEdit }: ColumnPicks & { canEdit: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const [only] = options
  const shown = expanded || options.length <= ROW ? options : options.slice(0, ROW - 1)
  const rest = options.length - shown.length
  return (
    <div
      className={cx(
        'grid grid-cols-[4.25rem_1fr] gap-2 lg:max-xl:grid-cols-[3.75rem_1fr] lg:max-xl:gap-1.5 wide:grid-cols-[4.75rem_1fr]',
        shown.length <= ROW && 'items-center',
      )}
    >
      <dt className={cx('text-note text-quiet', shown.length > ROW && 'pt-2.25')}>
        {column.label}
      </dt>
      <dd
        className={cx(
          'flex min-w-0 items-center gap-x-1.5 gap-y-2.5 max-lg:gap-x-3 lg:max-xl:gap-x-1 wide:gap-x-3',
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
            <SortablePerk
              key={option.name}
              column={column}
              option={option}
              index={index}
              canEdit={canEdit}
            />
          ))
        )}
        {options.length > ROW && (
          <button
            type="button"
            aria-label={`Show ${expanded ? 'fewer' : `${rest} more`} choices for ${column.label}`}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed text-note font-semibold text-quiet transition-colors hover:border-ink/40 hover:text-ink"
          >
            {expanded ? <ChevronUp size={15} /> : `+${rest}`}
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
  canEdit: boolean
}

function SortablePerk({ column, option, index, canEdit }: SortablePerkProps) {
  const type = perkType(column.socket)
  const { ref, isDragging } = useSortable({
    id: `${type}-${option.name}`,
    index,
    data: { name: option.name },
    disabled: !canEdit,
    ...sortableKind(type),
  })
  return (
    <Hint text={option.name} side="top">
      <button
        type="button"
        ref={canEdit ? ref : null}
        aria-label={`${option.name}, choice ${index + 1}${canEdit ? '. Drag to reorder.' : ''}`}
        className={cx(
          'relative flex shrink-0 rounded-full transition-[scale] pointer-coarse:after:absolute pointer-coarse:after:-inset-1',
          canEdit ? 'cursor-grab touch-none' : 'cursor-default',
          isDragging && 'z-10 scale-115 cursor-grabbing shadow-float',
        )}
      >
        <PerkIcon plug={option.plug} lit={litAt(index)} size="medium" {...iconLook(column)} />
        <Rank className="absolute -right-1 -bottom-1 ring-2 ring-well">{index + 1}</Rank>
      </button>
    </Hint>
  )
}

function RollMenu({ editor, roll, index, count }: RollCardProps & { count: number }) {
  const { duplicate, move, remove, removeAll } = editor
  return (
    <ActionMenu label={`Actions for roll ${index + 1}`} className="relative" finalFocus={openCard}>
      <Action icon={CopyPlus} onClick={() => duplicate(roll)}>
        Duplicate
      </Action>
      <Action icon={ArrowUp} disabled={index === 0} onClick={() => move(roll, index - 1)}>
        Move up
      </Action>
      <Action icon={ArrowDown} disabled={index === count - 1} onClick={() => move(roll, index + 1)}>
        Move down
      </Action>
      <Action icon={Trash2} danger onClick={() => remove(roll)}>
        Delete
      </Action>
      {count > 1 && (
        <Action icon={Trash2} isRed onClick={removeAll}>
          Delete all {count} rolls
        </Action>
      )}
    </ActionMenu>
  )
}
