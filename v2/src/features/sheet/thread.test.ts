import { describe, expect, it } from 'vite-plus/test'

import { drawJoint, drawSpine, laySpine, layThread } from './thread.ts'

describe('layThread', () => {
  it('starts and ends at a choice', () => {
    const pieces = layThread([[], [0], [2], []], 3, 10)
    expect(pieces.map(({ joint, continues }) => [Boolean(joint), continues])).toEqual([
      [false, false],
      [false, true],
      [true, false],
      [false, false],
    ])
    expect(pieces[2]!.joint).toEqual({ left: [5], right: [25], meet: 15 })
  })

  it('stays straight where a perk continues in the same row', () => {
    expect(
      layThread(
        [
          [0, 3],
          [3, 5],
        ],
        6,
        10,
      )[1]!.joint!.meet,
    ).toBe(35)
  })

  it('crosses open columns between two perks', () => {
    const pieces = layThread([[1], [], [], [1]], 4, 10)
    for (const { pass } of pieces.slice(1, 3)) expect(pass! % 10).toBe(0)
    expect(pieces[3]!.joint!.left).toEqual([pieces[2]!.pass])
  })

  it('draws nothing without a choice', () => {
    expect(layThread([[], []], 4, 10)).toEqual([{ continues: false }, { continues: false }])
  })
})

it('draws one path per end', () => {
  const paths = drawJoint({ left: [5], right: [5, 25], meet: 5 }, 20)
  expect(paths).toEqual(['M0 5H10Q10 5 10 5V5', 'M10 5V5Q10 5 10 5H20', 'M10 5V17Q10 25 18 25H20'])
})

describe('laySpine', () => {
  it('runs from the first to the last choice', () => {
    const [none, first, open, last] = laySpine([[], [2], [], [1]], [2, 4, 5, 2], 10, 20)
    expect(none).toBeUndefined()
    expect(first).toEqual({
      from: 40,
      to: 50,
      branches: [{ side: 'left', y: 40, above: false, below: true }],
    })
    expect(open).toEqual({ from: 0, to: 70, branches: [] })
    expect(last).toEqual({
      from: 0,
      to: 20,
      branches: [{ side: 'right', y: 20, above: true, below: false }],
    })
  })

  it('shows even a single choice', () => {
    expect(drawSpine(laySpine([[0]], [3], 10, 20)[0]!, 30)).toEqual(['M15 20H0'])
  })
})
