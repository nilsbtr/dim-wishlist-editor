import { useState } from 'react'

import type { PerkColumn } from '../../domain/armory.ts'
import { type Drop, judge, randomDrop } from '../../domain/drop.ts'
import type { Perks } from '../../domain/roll.ts'

interface Run {
  /** Counts the copies, so that each one plays its animation. */
  id: number
  drop: Drop
  /** How many reels have stopped. Nobody knows more than what they show. */
  stopped: number
}

/** Lets a copy of the weapon drop and tells what DIM makes of it. */
export function useDropTest<T extends { perks: Perks }>(columns: PerkColumn[], entries: T[]) {
  const [run, setRun] = useState<Run>()
  const { match, closest } = run ? judge(entries, run.drop) : {}
  return {
    run,
    /** All reels have stopped, so it is clear what the copy is. */
    settled: run !== undefined && run.stopped >= columns.length,
    match,
    closest,
    /** With perks the copy gets those, otherwise any. */
    start: (perks?: Perks) =>
      setRun((previous) => ({
        id: (previous?.id ?? 0) + 1,
        drop: randomDrop(columns, perks),
        stopped: 0,
      })),
    /** Reels stop from left to right. One that is not on screen counts as soon as the next stops. */
    stop: (index: number) =>
      setRun((current) => current && { ...current, stopped: Math.max(current.stopped, index + 1) }),
    close: () => setRun(undefined),
  }
}

export type DropTest<T extends { perks: Perks }> = ReturnType<typeof useDropTest<T>>
