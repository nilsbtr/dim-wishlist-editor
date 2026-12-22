import { describe, expect, it } from 'vite-plus/test'

import { canEnhance } from './enhanced.ts'

describe('canEnhance', () => {
  const barrel = { kind: 'barrels', isListed: true, isInRecipe: false }
  const trait = { ...barrel, kind: 'frames' }

  it('does not trust the pool of a weapon that has no upgrades', () => {
    expect(canEnhance(undefined, barrel)).toBe(false)
    expect(canEnhance(undefined, trait)).toBe(false)
  })

  it('gives weapons with gear tiers everything that their pools list', () => {
    expect(canEnhance('tier', barrel)).toBe(true)
    expect(canEnhance('tier', { ...barrel, isListed: false })).toBe(false)
  })

  it('only gives enhanced copies their traits, unless they can be shaped too', () => {
    expect(canEnhance('enhance', trait)).toBe(true)
    expect(canEnhance('enhance', barrel)).toBe(false)
    expect(canEnhance('enhance', { ...barrel, isInRecipe: true })).toBe(true)
  })

  it('goes by the recipe of craftable weapons', () => {
    expect(canEnhance('shape', trait)).toBe(false)
    expect(canEnhance('shape', { ...trait, isInRecipe: true })).toBe(true)
  })
})
