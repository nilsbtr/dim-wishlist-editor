import { describe, expect, it } from 'vite-plus/test'

import { statusOf } from './columns.ts'

const RANDOM = 1
const REUSABLE = 2
const INLINE = 4
const RECIPE = 16
const RETIRED = 32

const clues = {
  kind: 'barrels',
  name: 'Smallbore',
  release: 420,
  flags: RANDOM,
  appended: false,
  missingInRecipe: false,
  craftableExotic: false,
  besideRandom: true,
  seen: false,
  missed: false,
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

  it('doubts parts that many copies should have but do not', () => {
    const missed = { ...clues, kind: 'magazines_gl', name: 'Sticky Grenades', missed: true }
    expect(statusOf(missed)).toBe('unlikely')
    expect(statusOf({ ...missed, flags: RANDOM | RECIPE })).toBe('random')
    expect(statusOf({ ...missed, kind: 'frames', name: 'Golden Tricorn' })).toBe('random')
  })

  it('leaves perks of fixed rolls to old copies where the rest drops at random', () => {
    const fixed = { ...clues, kind: 'frames', name: 'Kill Clip', flags: INLINE }
    expect(statusOf(fixed)).toBe('older')
    expect(statusOf({ ...fixed, missed: true })).toBe('unlikely')
    expect(statusOf({ ...fixed, besideRandom: false })).toBe('always')
  })

  it('keeps retired perks for old copies', () => {
    const dropMag = { ...clues, kind: 'magazines', name: 'Drop Mag' }
    expect(statusOf(dropMag)).toBe('older')
    expect(statusOf({ ...dropMag, release: 530 })).toBe('unlikely')
    expect(statusOf({ ...dropMag, release: 530, seen: true })).toBe('older')
    expect(statusOf({ ...clues, kind: 'frames', flags: RANDOM | RETIRED })).toBe('older')
  })

  it('never hides origin traits and fixed perks', () => {
    expect(statusOf({ ...clues, kind: 'origins', appended: true })).toBe('always')
    const fixed = { ...clues, flags: REUSABLE, besideRandom: false }
    expect(statusOf({ ...fixed, missingInRecipe: true })).toBe('always')
  })

  it('separates shaping from drops', () => {
    expect(statusOf({ ...clues, flags: RECIPE })).toBe('craftable')
    expect(statusOf({ ...clues, flags: RANDOM | RECIPE, craftableExotic: true })).toBe('craftable')
  })
})
