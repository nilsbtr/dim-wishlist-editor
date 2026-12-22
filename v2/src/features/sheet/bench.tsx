import { Dices, RotateCw, X } from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react'

import { type Entry, notesOf } from '../../domain/dim/serialize.ts'
import { compare } from '../../domain/drop.ts'
import type { Roll } from '../../storage/db.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'
import { textLinkClass } from '../../ui/popup.ts'
import { Kbd } from '../../ui/surfaces.tsx'
import { DroppedWeapon } from '../drop/dropped-weapon.tsx'
import { noteOn, Reel } from '../drop/reel.tsx'
import { Stats } from './stats.tsx'
import type { RollEditor } from './use-roll-editor.ts'

/** Below the perks: what they do to the weapon, or a copy of it to try the rolls on. */
export const Bench = ({ editor }: { editor: RollEditor }) =>
  editor.test.run ? <DropTest editor={editor} /> : <StatsBar editor={editor} />

function StatsBar({ editor }: { editor: RollEditor }) {
  const { stats, tried, rolls, test } = editor
  return (
    <div className="flex items-center gap-5 max-lg:flex-col max-lg:items-stretch max-lg:gap-4">
      <Stats
        stats={stats}
        className="min-w-0 grow grid-cols-2 gap-x-6 sm:grid-cols-4 lg:gap-x-4.5 @4xl:grid-cols-6"
      />
      <div className="flex flex-col gap-1.5 lg:w-45 lg:border-l lg:pl-5">
        <Button
          look="outline"
          size="small"
          disabled={rolls.length === 0}
          onClick={() => test.start()}
          className="justify-center"
        >
          <Dices size={16} aria-hidden /> Test a drop
          <Kbd className="-mr-1 ml-0.5 max-lg:hidden">T</Kbd>
        </Button>
        <p
          className={cx(
            'truncate text-center text-note',
            tried ? 'text-accent-ink' : 'text-quiet max-lg:hidden',
          )}
        >
          {tried ? `With ${tried.name}` : 'See what DIM marks'}
        </p>
      </div>
    </div>
  )
}

function DropTest({ editor }: { editor: RollEditor }) {
  const { armory, weapon, columns, test } = editor
  const { run, settled, match, closest, start, close, settle } = test
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // The result needs more room than the question.
    panel.current?.scrollIntoView({ block: settled ? 'end' : 'nearest', behavior: 'smooth' })
  }, [settled])
  if (!run) return null

  /** The roll that the perks are compared with. */
  const asked = (match ?? closest?.entry)?.perks
  const fits = asked && compare(asked, run.drop)
  return (
    <div ref={panel} className="scroll-mb-4 animate-rise [animation-duration:220ms]">
      <div className="flex items-center gap-4.5">
        <DroppedWeapon
          key={run.id}
          icon={weapon.icon}
          watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
          rarity={weapon.rarity}
          verdict={settled ? match?.roll.verdict : undefined}
          className="size-13"
        />
        <div aria-live="polite" className="min-h-11 min-w-0 grow">
          {settled ? (
            <Verdict editor={editor} />
          ) : (
            <p className="pt-2.5 text-small text-quiet">A new copy drops …</p>
          )}
        </div>
        <div className="flex shrink-0 gap-1 self-start">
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
        className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2 @3xl:grid-cols-[repeat(var(--fitting),minmax(0,1fr))] @6xl:grid-cols-[repeat(var(--all),minmax(0,1fr))] @6xl:gap-x-3"
        style={
          {
            maxWidth: `${columns.length * 20}rem`,
            '--all': columns.length,
            // Two even rows if one would be too tight.
            '--fitting': columns.length > 5 ? Math.ceil(columns.length / 2) : columns.length,
          } as CSSProperties
        }
      >
        {columns.map((column, index) => {
          const isFitting = fits?.get(column.socket)
          return (
            <Reel
              key={column.socket}
              column={column}
              dropped={wantedFirst(run.drop.get(column.socket) ?? [], asked?.[column.socket])}
              index={index}
              lit={isFitting ? 'first' : undefined}
              verdict={match?.roll.verdict}
              note={!settled || !fits ? undefined : noteOn(isFitting)}
              onStop={index === columns.length - 1 ? settle : undefined}
            />
          )
        })}
      </div>
    </div>
  )
}

/** Of the perks that every copy has, the one the roll is about. */
const wantedFirst = <T extends { hashes: number[] }>(dropped: T[], wanted: number[] = []) =>
  dropped.toSorted((a, b) => rankIn(wanted, a) - rankIn(wanted, b))
const rankIn = (wanted: number[], { hashes }: { hashes: number[] }) =>
  hashes.some((hash) => wanted.includes(hash)) ? 0 : 1

/** What DIM makes of the copy, in words. */
function Verdict({ editor }: { editor: RollEditor }) {
  const { rolls, active, select, options, test } = editor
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

  if (match) {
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
        {notes ? `DIM shows \u201C${notes}\u201D` : 'DIM shows it without notes.'}
        {later && ` Roll ${numberOf(later)} fits too, but comes later.`}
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
        (closest.fits > 0
          ? `Closest is ${sourceOf(closest.entry, numberOf(closest.entry.roll))}, with ${closest.fits} of ${closest.of} columns.`
          : 'No roll asks for any of its perks.')}
    </Lines>
  )
}

const sourceOf = ({ skipped }: Entry, number: number) =>
  (number > 0 ? `roll ${number}` : 'a roll of its duplicate') +
  (skipped.length > 0 ? ', as a partial match' : '')

interface LinesProps {
  title: string
  children: ReactNode
  actions: ReactNode
}

const Lines = ({ title, children, actions }: LinesProps) => (
  <div className="animate-rise [animation-duration:200ms]">
    <p className="font-semibold">{title}</p>
    <p className="flex flex-wrap gap-x-3 text-note text-quiet">
      <span className="line-clamp-2 min-w-0">{children}</span>
      {actions}
    </p>
  </div>
)
