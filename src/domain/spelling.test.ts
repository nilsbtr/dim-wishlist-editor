import { describe, expect, it } from 'vite-plus/test'

import { isOneOff, Spelling } from './spelling.ts'

describe('isOneOff', () => {
  it('takes one slip of any kind', () => {
    for (const slip of ['outlw', 'outllaw', 'outlow', 'uotlaw', 'outlaw'])
      expect(isOneOff(slip, 'outlaw'), slip).toBe(true)
  })

  it('refuses two', () => {
    for (const other of ['otlw', 'uotlwa', 'inlaws', 'out', '']) {
      expect(isOneOff(other, 'outlaw'), other).toBe(false)
      expect(isOneOff('outlaw', other), other).toBe(false)
    }
  })
})

describe('correct', () => {
  const words = ['fatebringer', 'explosive', 'payload', 'kill', 'clip', 'howl', 'hand', 'cannon']
  const spelling = new Spelling(words, (word) => word === 'hc')

  it('fixes slips, also in words that are not typed to their end', () => {
    expect(spelling.correct('fatebrnger')).toBe('fatebringer')
    expect(spelling.correct('explsive payload')).toBe('explosive payload')
    expect(spelling.correct('fatebrig')).toBe('fatebringer')
    expect(spelling.correct('explosve + paylaod')).toBe('explosive + payload')
  })

  it('puts words together and takes them apart', () => {
    expect(spelling.correct('fate bringer')).toBe('fatebringer')
    expect(spelling.correct('killclip')).toBe('kill clip')
  })

  it('leaves everything alone that is right, short or beyond help', () => {
    for (const text of ['', 'fateb', 'hc', 'kill clip', 'hwl', 'qwertz', 'fatebrnger qwertz'])
      expect(spelling.correct(text), text).toBeUndefined()
  })
})
