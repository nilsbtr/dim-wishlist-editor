import type { PerkColumn, PerkOption } from '../../domain/armory.ts'
import { compare } from '../../domain/drop.ts'
import type { Perks, Verdict } from '../../domain/roll.ts'
import type { DropMark } from '../../ui/perk-row.tsx'
import type { DropTest } from './use-drop-test.ts'

/** Of the perks that every copy has, the ones a roll is about first. */
export const wantedFirst = (dropped: PerkOption[], wanted: number[] = []) =>
  dropped.toSorted((a, b) => rankIn(wanted, a) - rankIn(wanted, b))
const rankIn = (wanted: number[], { hashes }: PerkOption) =>
  hashes.some((hash) => wanted.includes(hash)) ? 0 : 1

/**
 * Where a dropped copy is on the board: one perk for each column whose reel has stopped. Once all
 * have, it also says which of them made DIM decide, or what kept the closest roll from matching.
 */
export function marksOf<T extends { perks: Perks }>(
  columns: PerkColumn[],
  { run, settled, match, closest }: DropTest<T>,
  describe: (entry: T) => { name: string; verdict: Verdict },
): Map<number, DropMark> {
  const marks = new Map<number, DropMark>()
  if (!run) return marks
  const entry = settled ? (match ?? closest?.entry) : undefined
  const fits = entry && compare(entry.perks, run.drop)
  for (const { socket } of columns.slice(0, run.stopped)) {
    const dropped = run.drop.get(socket) ?? []
    const isFitting = fits?.get(socket)
    const [option] = wantedFirst(dropped, entry?.perks[socket])
    // Where every copy has all perks, only the one that matters is worth a mark.
    if (!option || (dropped.length > 1 && !isFitting)) continue
    if (!entry || isFitting === undefined) marks.set(socket, { perk: option.name, mark: 'dropped' })
    else {
      const { name, verdict } = describe(entry)
      const mark = !isFitting ? 'misses' : match ? verdict : 'fits'
      marks.set(socket, { perk: option.name, mark, roll: name })
    }
  }
  return marks
}
