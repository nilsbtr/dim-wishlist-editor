import { useState } from 'react'

import type { PerkColumn } from '../../domain/armory.ts'
import { type Drop, judge, randomDrop } from '../../domain/drop.ts'
import type { Perks } from '../../domain/roll.ts'

interface Run {
  /** Counts the copies, so that each one plays its animation. */
  id: number
  drop: Drop
  /** All reels have stopped. Until then nobody knows what it is. */
  settled: boolean
}

/** Lets a copy of the weapon drop and tells what DIM makes of it. */
export function useDropTest<T extends { perks: Perks }>(columns: PerkColumn[], entries: T[]) {
  const [run, setRun] = useState<Run>()
  const { match, closest } = run ? judge(entries, run.drop) : {}
  return {
    run,
    settled: run?.settled ?? false,
    match,
    closest,
    /** With perks the copy gets those, otherwise any. */
    start: (perks?: Perks) =>
      setRun((previous) => ({
        id: (previous?.id ?? 0) + 1,
        drop: randomDrop(columns, perks),
        settled: false,
      })),
    settle: () => setRun((current) => current && { ...current, settled: true }),
    close: () => setRun(undefined),
  }
}

export type DropTest<T extends { perks: Perks }> = ReturnType<typeof useDropTest<T>>
