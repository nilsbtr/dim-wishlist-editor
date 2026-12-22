import { Dices, RotateCw } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'

import {
  chosenColumns,
  chosenOptions,
  isChosen,
  joinNames,
  type Perks,
  togglePerk,
} from '../../domain/roll.ts'
import { AmmoBadge, ElementBadge } from '../../ui/badge.tsx'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { litAt, WeaponIcon } from '../../ui/game-icon.tsx'
import { columnClass, ColumnHead, gridOf, PerkFace, perkRowClass } from '../../ui/perk-row.tsx'
import { Steady } from '../../ui/steady.tsx'
import { Trace } from '../../ui/trace.tsx'
import { DroppedWeapon } from '../drop/dropped-weapon.tsx'
import { arrivalOf, marksOf, outcomesOf } from '../drop/marks.ts'
import { EmptyReel, Reel } from '../drop/reel.tsx'
import { useDropTest } from '../drop/use-drop-test.ts'
import { EXAMPLE, EXAMPLE_COLUMNS, EXAMPLE_ROLL } from './example-data.ts'
import { KeepRoll } from './keep-roll.tsx'

const grid = gridOf(EXAMPLE_COLUMNS)
const gridClass =
  'mt-3.5 grid grid-cols-(--all) gap-3 max-sm:grid-cols-2 max-sm:gap-2 lg:max-xl:grid-cols-2'

/** The first column does not matter for the roll, so small screens leave it out. */
const onlyWide = (index: number) => index === 0 && 'max-sm:hidden lg:max-xl:hidden'

/** A small version of the editor. The first copy drops by itself, everything else is up to you. */
export function Example({ className }: { className?: string }) {
  const [perks, setPerks] = useState(EXAMPLE_ROLL)
  const [popped, setPopped] = useState<string>()
  const test = useDropTest(EXAMPLE_COLUMNS, [{ perks }])
  const { run, settled, match, start, stop } = test

  /** Nothing drops by itself any more once somebody plays with it. */
  const touched = useRef(false)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!touched.current) start(EXAMPLE_ROLL)
      touched.current = true
    }, 1100)
    return () => clearTimeout(timer)
  }, [start])

  const outcomes = outcomesOf(EXAMPLE_COLUMNS, test)
  const marks = marksOf(EXAMPLE_COLUMNS, test, () => ({ name: 'Your roll', verdict: 'good' }))
  const stops = EXAMPLE_COLUMNS.map(({ socket, options }) => {
    const drop = marks.get(socket)
    const index = options.findIndex((option) =>
      run ? option.name === drop?.perk : perks[socket]?.[0] === option.hashes[0],
    )
    return index < 0 ? undefined : index
  })
  const missing = EXAMPLE_COLUMNS.findIndex(({ socket }) => marks.get(socket)?.mark === 'misses')
  return (
    <section aria-label="Try it" className={cx('panel p-4 max-sm:p-3', className)}>
      <div className="flex items-center gap-3.5 px-1">
        <WeaponIcon {...EXAMPLE} className="size-13 rounded-lg" />
        <div className="min-w-0 grow">
          <p className="font-serif text-title font-bold tracking-tight">{EXAMPLE.name}</p>
          <div className="mt-1 flex gap-1.5">
            <ElementBadge element="Kinetic" />
            <AmmoBadge ammo="Primary" />
          </div>
        </div>
        <p className="self-start pt-1 text-note whitespace-nowrap text-quiet">
          <span className="pointer-coarse:hidden">Pick any perks</span>
          <span className="hidden pointer-coarse:inline">Tap any perk</span>
        </p>
      </div>

      <div className={cx('relative', gridClass)} style={grid.style}>
        {EXAMPLE_COLUMNS.map((column, index) => {
          const picked = chosenOptions(column, perks)
          return (
            <div key={column.socket} data-column className={cx(columnClass, onlyWide(index))}>
              <ColumnHead label={column.label} picked={picked.length} />
              <div
                role="group"
                aria-label={column.label}
                className="flex flex-col gap-0.5 tray p-1.5 max-sm:p-1"
              >
                {column.options.map((option) => {
                  const isPicked = isChosen(perks, column.socket, option)
                  const mark = marks.get(column.socket)
                  const drop = mark?.perk === option.name ? mark : undefined
                  return (
                    <button
                      key={option.name}
                      type="button"
                      aria-pressed={isPicked}
                      data-lit={litAt(picked.indexOf(option))}
                      data-mark={drop?.mark}
                      onClick={() => {
                        touched.current = true
                        setPopped(isPicked ? undefined : option.name)
                        setPerks(togglePerk(perks, column.socket, option))
                      }}
                      className={perkRowClass(isPicked)}
                    >
                      <PerkFace
                        column={column}
                        option={option}
                        picked={picked}
                        popped={popped === option.name}
                        drop={drop}
                        faded={run !== undefined && !drop && !isPicked}
                      />
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
        <Trace
          key={run?.id}
          stops={stops}
          brokenAt={missing < 0 ? undefined : missing}
          isRunning={settled}
          className={run ? (settled && match ? 'text-good' : 'text-ink') : 'text-accent-line'}
        />
      </div>

      <div className="mt-3 flex min-h-10 items-center justify-between gap-x-4 gap-y-2.5 px-1 max-sm:flex-col max-sm:items-start">
        <Steady largest={<Question>{LONGEST}</Question>}>
          <Question>{sentenceOf(perks)}</Question>
        </Steady>
        <KeepRoll perks={perks} />
      </div>

      <div className="mt-3 border-t border-line/70 pt-4">
        <div className="flex items-center gap-4.5 px-1">
          {run ? (
            <DroppedWeapon
              key={run.id}
              {...EXAMPLE}
              verdict={settled && match ? 'good' : undefined}
              delay={arrivalOf(EXAMPLE_COLUMNS)}
              className="size-13"
            />
          ) : (
            <span className="size-13 shrink-0 rounded-lg border border-dashed" />
          )}
          <Steady isLive largest={<Answer />} className="min-w-0 grow">
            {settled ? (
              <div
                key={String(match !== undefined)}
                className="animate-rise [animation-duration:200ms]"
              >
                <Answer isMatch={match !== undefined} />
              </div>
            ) : (
              <p className="text-small text-quiet">
                {run ? 'A new copy drops …' : 'Waiting for a drop'}
              </p>
            )}
          </Steady>
          <Button
            look="outline"
            size="small"
            onClick={() => {
              touched.current = true
              start()
            }}
          >
            {run ? <RotateCw size={15} aria-hidden /> : <Dices size={16} aria-hidden />}
            {run ? 'Drop again' : 'Test a drop'}
          </Button>
        </div>
        <div key={run?.id} className={gridClass} style={grid.style}>
          {EXAMPLE_COLUMNS.map((column, index) => (
            <div key={column.socket} className={cx('min-w-0', onlyWide(index))}>
              {run ? (
                <Reel
                  column={column}
                  dropped={run.drop.get(column.socket)!}
                  index={index}
                  stopped={index < run.stopped}
                  outcome={outcomes.get(column.socket)}
                  verdict="good"
                  onStop={() => stop(index)}
                />
              ) : (
                <EmptyReel />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

const Question = ({ children }: { children: ReactNode }) => (
  <p className="text-small text-pretty text-quiet">
    DIM looks for <b className="font-medium text-ink">{children}</b>.
  </p>
)

const Answer = ({ isMatch }: { isMatch?: boolean }) => (
  <>
    <p className="font-semibold">{isMatch ? 'Thumbs-up in DIM' : 'DIM leaves it unmarked'}</p>
    <p className="text-note text-pretty text-quiet">
      {isMatch ? 'This copy has what you asked for.' : 'This copy misses something you want.'}
    </p>
  </>
)

/** More names than this only repeat what the board shows. */
const MAX_NAMES = 2

/** What the picked perks mean, in the words of a player. */
function sentenceOf(perks: Perks) {
  const parts = chosenColumns(perks).map(([socket]) => {
    const column = EXAMPLE_COLUMNS.find((entry) => entry.socket === socket)!
    const names = chosenOptions(column, perks).map(({ name }) => name)
    return names.length > MAX_NAMES
      ? `one of ${names.length} perks in ${column.label}`
      : joinNames(names)
  })
  return parts.length > 0 ? parts.join(', and ') : `any ${EXAMPLE.name}`
}

/** The longest names of every column that the screen shows. */
const LONGEST = EXAMPLE_COLUMNS.map(({ socket, options }, index) => (
  <span key={socket} className={cx(onlyWide(index))}>
    {index > 0 && <span className={cx(index === 1 && onlyWide(0))}>, and </span>}
    {joinNames(
      options
        .map(({ name }) => name)
        .toSorted((one, other) => other.length - one.length)
        .slice(0, MAX_NAMES),
    )}
  </span>
))
