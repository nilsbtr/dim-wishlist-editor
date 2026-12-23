import type { Roll } from '../roll.ts'

/** Random numbers that are the same in every run, so a failing test fails again. */
export function randomFrom(seed: number) {
  let state = seed
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32
  }
  const below = (limit: number) => Math.floor(next() * limit)
  return { below, pick: <T>(items: readonly T[]) => items[below(items.length)]! }
}
export type Random = ReturnType<typeof randomFrom>

export const makeRoll = (id: string, content: Partial<Roll> = {}): Roll => ({
  id,
  verdict: 'good',
  usage: '',
  notes: '',
  perks: {},
  ...content,
})

let count = 0

/** Something a player does to the rolls of a weapon. */
export function editRandomly({ below, pick }: Random, rolls: Roll[]): Roll[] {
  const place = below(rolls.length)
  const roll = rolls[place]
  const add = () => rolls.toSpliced(below(rolls.length + 1), 0, makeRoll(`roll${++count}`))
  if (!roll) return add()
  const set = (content: Partial<Roll>) => rolls.with(place, { ...roll, ...content })
  return pick([
    add,
    add,
    () => rolls.toSpliced(place, 1),
    () => rolls.toSpliced(place, 1).toSpliced(below(rolls.length), 0, roll),
    () => rolls.toSpliced(place, 1).toSpliced(below(rolls.length), 0, roll),
    () => set({ verdict: pick(['good', 'trash']) }),
    () => set({ usage: pick(['', 'PvE', 'PvP']) }),
    () => set({ notes: `${roll.notes}${below(10)}` }),
    () => {
      const { [below(4)]: _, ...others } = roll.perks
      return set({ perks: others })
    },
    () => set({ perks: { ...roll.perks, [below(4)]: [1 + below(3), 4 + below(3)] } }),
    () => set({ perks: { ...roll.perks, [-1]: [1 + below(9)] } }),
  ])()
}
