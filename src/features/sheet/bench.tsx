import { Dices, RotateCw, X } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'

import { type Entry, notesOf } from '../../domain/dim/serialize.ts'
import { plural } from '../../domain/labels.ts'
import { compare, missesOf } from '../../domain/drop.ts'
import { joinNames } from '../../domain/roll.ts'
import type { Roll } from '../../storage/db.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'
import { gridOf } from '../../ui/perk-row.tsx'
import { textLinkClass } from '../../ui/popup.ts'
import { scrollTo } from '../../ui/scroll.ts'
import { Kbd } from '../../ui/surfaces.tsx'
import { DroppedWeapon } from '../drop/dropped-weapon.tsx'
import { arrivalOf, outcomesOf, wantedFirst } from '../drop/marks.ts'
import { Reel } from '../drop/reel.tsx'
import { EnhancedSwitch } from './enhanced-switch.tsx'
import { MasterworkPicker } from './masterwork-picker.tsx'
import { inColumn, inColumnClass } from './stat-switch.ts'
import { Stats } from './stats.tsx'
import type { RollEditor, Trial } from './use-roll-editor.ts'

/** Below the perks: what they do to the weapon, or a copy of it to try the rolls on. */
export const Bench = ({ editor }: { editor: RollEditor }) =>
  editor.test.run ? <DropTest editor={editor} /> : <StatsBar editor={editor} />

function StatsBar({ editor }: { editor: RollEditor }) {
  const { stats, trial, rolls, test, canEnhance, masterworks, masterwork } = editor
  const hasSwitches = canEnhance || masterworks.length > 0
  return (
    <>
      {trial && <TrialTag {...trial} />}
      <div className="flex items-center gap-5 max-md:flex-col max-md:items-stretch max-md:gap-4 lg:max-xl:gap-3.5">
        <Stats
          stats={stats}
          changed={trial?.changes.map(({ name }) => name)}
          masterwork={masterwork?.main}
          className="min-w-0 grow grid-cols-2 gap-x-6 sm:grid-cols-4 md:grid-cols-[repeat(auto-fit,minmax(6.25rem,1fr))] md:gap-x-3 xl:gap-x-4.5"
        />
        <div className="flex flex-col gap-1.5 md:w-36 md:border-l md:pl-3 max-lg:md:w-47 max-lg:md:pl-5 xl:w-47 xl:pl-5">
          <Button
            look="outline"
            size="small"
            disabled={rolls.length === 0}
            onClick={() => test.start()}
            className={cx('max-lg:h-11', hasSwitches ? inColumnClass : 'justify-center')}
          >
            <Dices size={16} aria-hidden /> Test a drop
            <Kbd className={hasSwitches ? inColumn.key : '-mr-1 ml-0.5 max-xl:hidden'}>T</Kbd>
          </Button>
          {hasSwitches ? (
            <div className="flex gap-1.5 *:min-w-0 *:grow md:flex-col max-md:*:basis-0">
              {canEnhance && <EnhancedSwitch editor={editor} />}
              <MasterworkPicker editor={editor} />
            </div>
          ) : (
            <p className="truncate text-center text-note text-quiet max-md:hidden lg:short:hidden">
              {rolls.length > 0 ? 'See what DIM marks' : 'Pick a perk to test'}
            </p>
          )}
        </div>
      </div>
    </>
  )
}

/**
 * What a click on the perk under the pointer would do. Lies on the edge above the stats, right where
 * the numbers move, and takes no room of its own.
 */
const TrialTag = ({ option, first, replaces, rank, changes }: Trial) => (
  <p className="pointer-events-none absolute -top-3.5 tight:-top-6.5 left-3 z-5 flex h-7 max-w-[calc(100%-1.5rem)] animate-appear items-center gap-3 rounded-full border bg-float px-3 text-note whitespace-nowrap text-quiet shadow-float max-md:hidden xl:left-4">
    <span className="truncate">
      <b className="font-semibold text-ink">{option.name}</b>
      {replaces ? ' as the only choice' : rank > 1 && ` as choice ${rank}`}
    </span>
    <span className="flex gap-2.5 border-l pl-3">
      <span>
        {first && first !== option
          ? `${changes.length > 0 ? 'vs' : 'same stats as'} ${first.name}`
          : changes.length === 0 && 'no change to the stats'}
      </span>
      {changes.map(({ name, by, isGain }) => (
        <span
          key={name}
          className={cx('font-semibold tabular-nums', isGain ? 'text-good' : 'text-trash')}
        >
          {name} {signed(by)}
        </span>
      ))}
    </span>
    {rank > 1 && (
      <span className="border-l pl-3 pointer-coarse:hidden max-xl:hidden">
        Shift+click takes only this one
      </span>
    )}
  </p>
)

function DropTest({ editor }: { editor: RollEditor }) {
  const { armory, weapon, columns, test } = editor
  const grid = gridOf(columns)
  const { run, settled, match, closest, start, close, stop } = test
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // The result needs more room than the question.
    scrollTo(panel.current, settled ? 'end' : 'nearest')
  }, [settled])
  if (!run) return null

  /** The roll that the perks are compared with. */
  const asked = (match ?? closest?.entry)?.perks
  const outcomes = outcomesOf(columns, test)
  return (
    <div
      ref={panel}
      className="scroll-mb-4 max-lg:md:scroll-mb-28 animate-rise [animation-duration:220ms]"
    >
      <div className="flex items-center gap-4.5 max-sm:items-start max-sm:gap-3.5">
        <DroppedWeapon
          key={run.id}
          icon={weapon.icon}
          watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
          rarity={weapon.rarity}
          verdict={settled ? match?.roll.verdict : undefined}
          delay={arrivalOf(columns)}
          className="size-13"
        />
        <div aria-live="polite" className="min-h-11 min-w-0 grow">
          {settled ? (
            <Verdict editor={editor} />
          ) : (
            <p className="pt-2.5 text-small text-quiet">A new copy drops …</p>
          )}
        </div>
        <div className="flex shrink-0 gap-1 self-start max-sm:gap-0">
          <Button look="outline" size="small" onClick={() => start()}>
            <RotateCw size={15} aria-hidden /> <span className="max-sm:sr-only">Drop again</span>
            <Kbd className="-mr-1 ml-0.5 max-lg:hidden">T</Kbd>
          </Button>
          <Hint text="Back to the stats" side="top">
            <Button look="icon" size="small" aria-label="Back to the stats" onClick={close}>
              <X size={18} />
            </Button>
          </Hint>
        </div>
      </div>
      {/* The same columns as on the board above. */}
      <div
        key={run.id}
        className={cx(
          'mt-3 grid grid-cols-2 gap-x-3 gap-y-2 max-lg:gap-x-2 lg:max-xl:mt-2 lg:max-xl:gap-x-2',
          grid.className,
          // Lower than the board, so one row is worth narrow columns.
          'lg:max-xl:grid-cols-(--all)',
        )}
        style={grid.style}
      >
        {columns.map((column, index) => (
          <Reel
            key={column.socket}
            column={column}
            dropped={wantedFirst(run.drop.get(column.socket) ?? [], asked?.[column.socket])}
            index={index}
            stopped={index < run.stopped}
            outcome={outcomes.get(column.socket)}
            verdict={match?.roll.verdict}
            onStop={() => stop(index)}
          />
        ))}
      </div>
    </div>
  )
}

/** What DIM makes of the copy, in words. */
function Verdict({ editor }: { editor: RollEditor }) {
  const { armory, columns, rolls, active, select, options, test } = editor
  const { run, match, closest, start } = test
  const numberOf = (roll: Roll) => rolls.indexOf(roll) + 1
  const link = (roll: Roll | undefined) =>
    roll &&
    roll !== active &&
    rolls.includes(roll) && (
      <button type="button" className={textLinkClass} onClick={() => select(roll.id)}>
        Open roll {numberOf(roll)}
      </button>
    )

  /** The perks a roll would have needed, "Firefly or Frenzy in Trait 2". */
  const needs = ({ perks }: Entry) => {
    const [first, ...more] = missesOf(perks, run!.drop)
    if (!first) return ''
    const [socket, hashes] = first
    const names = [...new Set(hashes.map((hash) => armory.plug(hash)?.name ?? 'an unknown perk'))]
    const wanted = names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} others`] : names
    const place = columns.find((column) => column.socket === socket)?.label
    return [
      joinNames(wanted),
      place && ` in ${place}`,
      more.length > 0 && ` and ${plural(more.length, 'more column')}`,
    ]
      .filter(Boolean)
      .join('')
  }

  if (match) {
    /** It would have decided, had it matched. */
    const earlier = closest?.entry.roll !== match.roll && closest?.entry
    const later = rolls.find(
      (roll) =>
        numberOf(roll) > numberOf(match.roll) &&
        [...compare(roll.perks, run!.drop).values()].every(Boolean),
    )
    const notes = notesOf(match, options)
    return (
      <Lines
        title={`${match.roll.verdict === 'good' ? 'Thumbs-up' : 'Thumbs-down'} from ${sourceOf(match, numberOf(match.roll))}`}
        actions={link(match.roll)}
      >
        {earlier &&
          `${startCase(sourceOf(earlier, numberOf(earlier.roll)))} comes first, but needs ${needs(earlier)}. `}
        {!earlier && later && `Roll ${numberOf(later)} fits too, but comes later. `}
        {notes && `DIM shows \u201C${notes}\u201D`}
        {!notes && !earlier && 'DIM shows it without notes.'}
      </Lines>
    )
  }
  const fitting = rolls.filter(({ perks }) => Object.keys(perks).every((key) => Number(key) >= 0))
  return (
    <Lines
      title="DIM leaves it unmarked"
      actions={
        <>
          {fitting.length > 0 && (
            <button
              type="button"
              className={textLinkClass}
              onClick={() => start(fitting[Math.floor(Math.random() * fitting.length)]!.perks)}
            >
              Drop one that fits
            </button>
          )}
          {closest && closest.fits > 0 && link(closest.entry.roll)}
        </>
      }
    >
      {closest &&
        (closest.fits > 0 ? (
          <>
            Closest is {sourceOf(closest.entry, numberOf(closest.entry.roll))}: {closest.fits} of{' '}
            {plural(closest.of, 'column')} {closest.fits === 1 ? 'fits' : 'fit'}.
            {/* Everybody else sees it below. */}
            <span className="sr-only"> It needs {needs(closest.entry)}.</span>
          </>
        ) : (
          'No roll asks for any of its perks.'
        ))}
    </Lines>
  )
}

const sourceOf = ({ skipped }: Entry, number: number) =>
  (number > 0 ? `roll ${number}` : 'a roll of its duplicate') +
  (skipped.length > 0 ? ', as a partial match' : '')

const signed = (by: number) => (by > 0 ? `+${by}` : `\u2212${-by}`)

const startCase = (text: string) => text[0]!.toUpperCase() + text.slice(1)

interface LinesProps {
  title: string
  children: ReactNode
  actions: ReactNode
}

const Lines = ({ title, children, actions }: LinesProps) => (
  <div className="animate-rise [animation-duration:200ms]">
    <p className="font-semibold">{title}</p>
    <p className="text-note text-quiet">
      <span className="mr-2">{children}</span>{' '}
      <span className="inline-flex flex-wrap gap-x-3">{actions}</span>
    </p>
  </div>
)
