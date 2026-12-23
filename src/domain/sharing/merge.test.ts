import { describe, expect, it } from 'vite-plus/test'

import { LIMITS } from './limits.ts'
import { nextPortion, replaces } from './merge.ts'
import { type Change, isShareable } from './messages.ts'
import { makeRoll } from './random-edits.ts'

const set = (fields: object, id = '1', weapon = 1): Change => ({
  id: 1,
  weapon,
  steps: [{ do: 'set', id, ...fields }],
})

describe('replaces', () => {
  it('finds typing in the same field', () => {
    expect(replaces(set({ notes: 'ab' }), set({ notes: 'a' }))).toBe(true)
    expect(replaces(set({ perks: { 1: [2], 2: [3] } }), set({ perks: { 1: [1] } }))).toBe(true)
    expect(replaces({ id: 2, details: { name: 'ab' } }, { id: 1, details: { name: 'a' } })).toBe(
      true,
    )
  })

  it('keeps everything that would be lost', () => {
    expect(replaces(set({ notes: 'ab' }), set({ usage: 'PvE' }))).toBe(false)
    expect(replaces(set({ notes: 'ab' }), set({ notes: 'a' }, '2'))).toBe(false)
    expect(replaces(set({ notes: 'ab' }), set({ notes: 'a' }, '1', 2))).toBe(false)
    expect(replaces(set({ perks: { 1: [2] } }), set({ perks: { 2: [1] } }))).toBe(false)
    expect(replaces(set({ notes: 'ab' }), set({ notes: 'a', perks: { 1: [1] } }))).toBe(false)
    const add: Change = {
      id: 1,
      weapon: 1,
      steps: [{ do: 'add', roll: makeRoll('1'), after: null }],
    }
    expect(replaces(set({ notes: 'ab' }), add)).toBe(false)
    expect(replaces({ id: 2, details: { name: 'a' } }, set({ notes: 'a' }))).toBe(false)
    expect(replaces(set({ notes: 'a' }), { id: 1, details: { name: 'a' } })).toBe(false)
  })
})

it('sends as much as fits into a message, but at least one change', () => {
  const large = set({ notes: 'x'.repeat(LIMITS.portion * 0.4) })
  expect(nextPortion([large, large, large])).toHaveLength(2)
  const huge = set({ notes: 'x'.repeat(LIMITS.portion * 2) })
  expect(nextPortion([huge, large])).toEqual([huge])
  expect(nextPortion([])).toEqual([])
})

it('knows which wishlists are too large to be shared', () => {
  const details = { name: 'Mine', description: '' }
  const sheet = (weapon: number, length: number, count = 1) => ({
    weapon,
    rolls: Array.from({ length: count }, (_, index) =>
      makeRoll(`${index}`, { notes: 'x'.repeat(length) }),
    ),
  })
  expect(isShareable(details, [sheet(1, LIMITS.notes)])).toBe(true)
  expect(isShareable(details, [sheet(1, LIMITS.notes + 1)])).toBe(false)
  expect(isShareable(details, [sheet(1, LIMITS.notes, 50)])).toBe(false)
  const many = Array.from({ length: 8 }, (_, index) => sheet(index + 1, LIMITS.notes, 40))
  expect(isShareable(details, many.slice(0, 7))).toBe(true)
  expect(isShareable(details, many)).toBe(false)
})
