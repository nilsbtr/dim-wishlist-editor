import { describe, expect, it } from 'vite-plus/test'

import { type Drop, judge } from '../../domain/drop.ts'
import type { Perks } from '../../domain/roll.ts'
import { armory } from '../../domain/test-armory.ts'
import { marksOf, outcomesOf } from './marks.ts'

const columns = armory.columns(4184168210)
const option = (column: number, index: number) => columns[column]!.options[index]!
/** The first perk of every column. */
const drop: Drop = new Map(columns.map(({ socket, options }) => [socket, [options[0]!]]))
const perks: Perks = {
  [columns[0]!.socket]: option(0, 0).hashes,
  [columns[2]!.socket]: [...option(2, 1).hashes, ...option(2, 2).hashes],
}
const test = (stopped: number, entry: { perks: Perks }) => {
  const settled = stopped === columns.length
  return {
    run: { id: 1, drop, stopped },
    settled,
    ...judge([entry], drop),
    start: () => {},
    stop: () => {},
    close: () => {},
  }
}
const describeRoll = () => ({ name: 'Roll 1', verdict: 'good' as const })

describe('what a dropped copy means', () => {
  it('stays open until every reel has stopped', () => {
    const running = test(2, { perks })
    expect(outcomesOf(columns, running).size).toBe(0)
    expect([...marksOf(columns, running, describeRoll).values()]).toEqual([
      { perk: option(0, 0).name, mark: 'dropped' },
      { perk: option(1, 0).name, mark: 'dropped' },
    ])
  })

  it('names what fits, what is missing and where anything goes', () => {
    const settled = test(columns.length, { perks })
    const outcomes = outcomesOf(columns, settled)
    expect(outcomes.get(columns[0]!.socket)).toEqual({ fits: true, asked: [option(0, 0).name] })
    expect(outcomes.get(columns[1]!.socket)).toEqual({ fits: undefined, asked: [] })
    expect(outcomes.get(columns[2]!.socket)).toEqual({
      fits: false,
      asked: [option(2, 1).name, option(2, 2).name],
    })
    const marks = marksOf(columns, settled, describeRoll)
    expect(marks.get(columns[0]!.socket)).toMatchObject({ mark: 'fits', roll: 'Roll 1' })
    expect(marks.get(columns[2]!.socket)).toMatchObject({ mark: 'misses', roll: 'Roll 1' })
  })

  it('shows the verdict where the copy matches', () => {
    const matching = test(columns.length, {
      perks: { [columns[0]!.socket]: option(0, 0).hashes },
    })
    const marks = marksOf(columns, matching, describeRoll)
    expect(marks.get(columns[0]!.socket)).toMatchObject({ mark: 'good' })
    expect(marks.get(columns[1]!.socket)).toMatchObject({ mark: 'dropped' })
  })
})
