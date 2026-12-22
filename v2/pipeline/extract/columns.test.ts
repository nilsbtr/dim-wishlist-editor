import { describe, expect, it } from 'vite-plus/test'

import { statusOf } from './columns.ts'

const RANDOM = 1
const REUSABLE = 2
const RECIPE = 16
const RETIRED = 32

const clues = {
  kind: 'barrels',
  name: 'Smallbore',
  flags: RANDOM,
  appended: false,
  missingInRecipe: false,
  craftableExotic: false,
  seen: false,
}

describe('statusOf', () => {
  it('trusts perks in the main part of a random pool', () => {
    expect(statusOf(clues)).toBe('random')
  })

  it('doubts parts behind the enhanced perks, unless a real copy has them', () => {
    const appended = { ...clues, name: 'Full Choke', appended: true }
    expect(statusOf(appended)).toBe('unlikely')
    expect(statusOf({ ...appended, seen: true })).toBe('older')
    expect(statusOf({ ...appended, flags: RANDOM | RECIPE })).toBe('random')
  })

  it('does not apply that rule to traits, whose pools are not shared', () => {
    expect(statusOf({ ...clues, kind: 'frames', appended: true })).toBe('random')
  })

  it('keeps retired perks for old copies', () => {
    expect(statusOf({ ...clues, kind: 'magazines', name: 'Drop Mag' })).toBe('older')
    expect(statusOf({ ...clues, kind: 'frames', flags: RANDOM | RETIRED })).toBe('older')
  })

  it('never hides origin traits and fixed perks', () => {
    expect(statusOf({ ...clues, kind: 'origins', appended: true })).toBe('always')
    expect(statusOf({ ...clues, flags: REUSABLE, missingInRecipe: true })).toBe('always')
  })

  it('separates shaping from drops', () => {
    expect(statusOf({ ...clues, flags: RECIPE })).toBe('craftable')
    expect(statusOf({ ...clues, flags: RANDOM | RECIPE, craftableExotic: true })).toBe('craftable')
  })
})
