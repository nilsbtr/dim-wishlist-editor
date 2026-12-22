import { Dices, RotateCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { compare } from '../../domain/drop.ts'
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
import { ColumnHead, PerkFace, perkRowClass } from '../../ui/perk-row.tsx'
import { DroppedWeapon } from '../drop/dropped-weapon.tsx'
import { noteOn, Reel } from '../drop/reel.tsx'
import { useDropTest } from '../drop/use-drop-test.ts'
import { EXAMPLE, EXAMPLE_COLUMNS, EXAMPLE_ROLL } from './example-data.ts'

/** The first column does not matter for the roll, so small screens leave it out. */
const onlyWide = (index: number) => index === 0 && 'max-sm:hidden'

/** A small version of the editor. The first copy drops by itself, everything else is up to you. */
export function Example({ className }: { className?: string }) {
  const [perks, setPerks] = useState(EXAMPLE_ROLL)
  const [popped, setPopped] = useState<string>()
  const { run, settled, match, start, settle } = useDropTest(EXAMPLE_COLUMNS, [{ perks }])

  /** Nothing drops by itself any more once somebody plays with it. */
  const touched = useRef(false)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!touched.current) start(EXAMPLE_ROLL)
      touched.current = true
    }, 1100)
    return () => clearTimeout(timer)
  }, [start])

  const fits = run && compare(perks, run.drop)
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
        <p className="self-start pt-1 text-note text-quiet max-sm:hidden">Pick any perks</p>
      </div>

      <div className="mt-3.5 grid grid-cols-3 gap-3 max-sm:grid-cols-2 max-sm:gap-2">
        {EXAMPLE_COLUMNS.map((column, index) => {
          const picked = chosenOptions(column, perks)
          return (
            <div key={column.socket} className={cx('min-w-0', onlyWide(index))}>
              <ColumnHead label={column.label} picked={picked.length} />
              <div
                role="group"
                aria-label={column.label}
                className="flex flex-col gap-0.5 tray p-1.5 max-sm:p-1"
              >
                {column.options.map((option) => {
                  const isPicked = isChosen(perks, column.socket, option)
                  return (
                    <button
                      key={option.name}
                      type="button"
                      aria-pressed={isPicked}
                      data-lit={litAt(picked.indexOf(option))}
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
                      />
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <p className="mt-3 min-h-10 px-1 text-small text-pretty text-quiet">
        DIM looks for <b className="font-medium text-ink">{sentenceOf(perks)}</b>.
      </p>

      <div className="mt-3 border-t border-line/70 pt-4">
        <div className="flex items-center gap-4.5 px-1">
          {run ? (
            <DroppedWeapon
              key={run.id}
              {...EXAMPLE}
              verdict={settled && match ? 'good' : undefined}
              className="size-13"
            />
          ) : (
            <span className="size-13 shrink-0 rounded-lg border border-dashed" />
          )}
          <div aria-live="polite" className="min-w-0 grow">
            {settled ? (
              <div
                key={String(match !== undefined)}
                className="animate-rise [animation-duration:200ms]"
              >
                <p className="font-semibold">
                  {match ? 'Thumbs-up in DIM' : 'DIM leaves it unmarked'}
                </p>
                <p className="text-note text-pretty text-quiet">
                  {match
                    ? 'This copy has what you asked for.'
                    : 'This copy misses something you want.'}
                </p>
              </div>
            ) : (
              <p className="text-small text-quiet">
                {run ? 'A new copy drops …' : 'Waiting for a drop'}
              </p>
            )}
          </div>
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
        <div
          key={run?.id}
          className="mt-3.5 grid grid-cols-3 gap-3 max-sm:grid-cols-2 max-sm:gap-2"
        >
          {EXAMPLE_COLUMNS.map((column, index) =>
            run ? (
              <div key={column.socket} className={cx(onlyWide(index))}>
                <Reel
                  column={column}
                  dropped={run.drop.get(column.socket)!}
                  index={index}
                  lit={fits?.get(column.socket) ? 'first' : undefined}
                  verdict="good"
                  note={settled ? noteOn(fits?.get(column.socket)) : undefined}
                  onStop={index === EXAMPLE_COLUMNS.length - 1 ? settle : undefined}
                />
              </div>
            ) : (
              <div key={column.socket} className={cx('h-15 tray', onlyWide(index))} />
            ),
          )}
        </div>
      </div>
    </section>
  )
}

/** What the picked perks mean, in the words of a player. */
function sentenceOf(perks: Perks) {
  const parts = chosenColumns(perks).map(([socket]) => {
    const column = EXAMPLE_COLUMNS.find((entry) => entry.socket === socket)!
    return joinNames(chosenOptions(column, perks).map(({ name }) => name))
  })
  return parts.length > 0 ? parts.join(', and ') : `any ${EXAMPLE.name}`
}
