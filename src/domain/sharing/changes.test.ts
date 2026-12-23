import { describe, expect, it } from 'vite-plus/test'

import type { Roll } from '../roll.ts'
import { applySteps, diffRolls, revertRolls } from './changes.ts'
import { editRandomly, makeRoll, randomFrom } from './random-edits.ts'

const [one, two, three, four] = ['1', '2', '3', '4'].map((id) => makeRoll(id)) as [
  Roll,
  Roll,
  Roll,
  Roll,
]
const idsOf = (rolls: Roll[]) => rolls.map(({ id }) => id).join('')

describe('diffRolls', () => {
  it('describes what a player did in one step', () => {
    const all = [one, two, three, four]
    expect(diffRolls(all, [two, three, four, one])).toEqual([{ do: 'move', id: '1', after: '4' }])
    expect(diffRolls(all, [four, one, two, three])).toEqual([{ do: 'move', id: '4', after: null }])
    expect(diffRolls(all, [one, three, four])).toEqual([{ do: 'remove', id: '2' }])
    expect(diffRolls([one], [one, two])).toEqual([{ do: 'add', roll: two, after: '1' }])
    expect(diffRolls(all, [...all])).toEqual([])
  })

  it('names only the fields and the columns that changed', () => {
    const before = makeRoll('1', { notes: 'Fun', perks: { 1: [1, 2], 2: [3], 3: [4] } })
    const after = { ...before, verdict: 'trash' as const, perks: { 1: [2, 1], 2: [3], 4: [5] } }
    expect(diffRolls([before], [after])).toEqual([
      { do: 'set', id: '1', verdict: 'trash', perks: { 1: [2, 1], 3: [], 4: [5] } },
    ])
  })

  it('always leads from one state to the other', () => {
    const random = randomFrom(1)
    for (let run = 0; run < 3000; run += 1) {
      let before: Roll[] = []
      for (let edit = random.below(12); edit > 0; edit -= 1) before = editRandomly(random, before)
      let after = before
      for (let edit = random.below(8); edit > 0; edit -= 1) after = editRandomly(random, after)
      const steps = diffRolls(before, after)
      expect(applySteps(before, steps)).toEqual(after)
      // The way over the network must not change anything.
      expect(applySteps(before, JSON.parse(JSON.stringify(steps)))).toEqual(after)
    }
  })
})

describe('applySteps', () => {
  it('leaves out what no longer changes anything', () => {
    const rolls = [one, two]
    expect(
      applySteps(rolls, [
        { do: 'add', roll: one, after: null },
        { do: 'remove', id: '3' },
        { do: 'move', id: '3', after: null },
        { do: 'move', id: '2', after: '1' },
        { do: 'move', id: '1', after: '3' },
        { do: 'set', id: '1', verdict: 'good' },
        { do: 'set', id: '3', verdict: 'trash' },
      ]),
    ).toBe(rolls)
  })

  it('puts a new roll at the end if the one before it is gone', () => {
    expect(idsOf(applySteps([one, two], [{ do: 'add', roll: three, after: '4' }]))).toBe('123')
  })

  it('merges changes to different parts of the same roll', () => {
    const start = [makeRoll('1', { perks: { 1: [1], 2: [2] } })]
    const [mine] = [{ ...start[0]!, notes: 'Mine', perks: { 1: [1, 5], 2: [2] } }]
    const [theirs] = [{ ...start[0]!, usage: 'PvE', perks: { 1: [1], 2: [2, 6] } }]
    const merged = makeRoll('1', { notes: 'Mine', usage: 'PvE', perks: { 1: [1, 5], 2: [2, 6] } })
    const [first, second] = [diffRolls(start, [mine]), diffRolls(start, [theirs])]
    expect(applySteps(applySteps(start, first), second)).toEqual([merged])
    expect(applySteps(applySteps(start, second), first)).toEqual([merged])
  })
})

describe('revertRolls', () => {
  it('brings back the exact start if nobody else changed anything', () => {
    const random = randomFrom(2)
    for (let run = 0; run < 1000; run += 1) {
      const history: Roll[][] = [[]]
      for (let edit = random.below(20); edit > 0; edit -= 1)
        history.push(editRandomly(random, history.at(-1)!))
      let now = history.at(-1)!
      for (let index = history.length - 1; index > 0; index -= 1) {
        now = revertRolls(now, history[index - 1]!, history[index]!)
        expect(now).toEqual(history[index - 1])
      }
      for (let index = 1; index < history.length; index += 1) {
        now = revertRolls(now, history[index]!, history[index - 1]!)
        expect(now).toEqual(history[index])
      }
    }
  })

  it('only takes back the own changes', () => {
    const start = [makeRoll('1', { perks: { 1: [1] } }), two]
    const mine = [{ ...start[0]!, verdict: 'trash' as const, perks: { 1: [1, 2] } }, two]
    // Somebody else added a roll, wrote notes and turned the order around.
    const now = [three, two, { ...mine[0]!, notes: 'Theirs' }]
    expect(revertRolls(now, start, mine)).toEqual([
      three,
      two,
      makeRoll('1', { notes: 'Theirs', perks: { 1: [1] } }),
    ])
  })

  it('leaves alone what somebody else has set since then', () => {
    const start = [one]
    const mine = [{ ...one, notes: 'Mine', usage: 'PvE' }]
    const now = [{ ...one, notes: 'Theirs', usage: 'PvE' }]
    expect(revertRolls(now, start, mine)).toEqual([{ ...one, notes: 'Theirs' }])
    expect(revertRolls([two], start, mine)).toEqual([two])
  })

  it('only takes away an added roll that nobody else has worked on', () => {
    expect(revertRolls([two, one], [one], [one, two])).toEqual([one])
    const now = [one, { ...two, notes: 'Theirs' }]
    expect(revertRolls(now, [one], [one, two])).toBe(now)
  })
})
