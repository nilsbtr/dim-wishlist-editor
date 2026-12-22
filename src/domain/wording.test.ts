import { expect, it } from 'vite-plus/test'

import { findNews } from './wording.ts'

/** Puts what is new in brackets. */
const mark = (before: string, after: string) =>
  findNews(before, after)
    .map(({ text, isNew }) =>
      isNew ? `[${text.trimEnd()}]${text.slice(text.trimEnd().length)}` : text,
    )
    .join('')

it('finds what a text says more than another', () => {
  expect(
    mark(
      'This weapon can be drawn unbelievably fast.',
      'This weapon can be drawn unbelievably fast. Reload is improved.',
    ),
  ).toBe('This weapon can be drawn unbelievably fast. [Reload is improved.]')
  expect(
    mark(
      'This weapon slowly reloads itself over time,\n\nup to double capacity.',
      'This weapon reloads itself at an improved rate over time,\n\nup to double capacity.',
    ),
  ).toBe('This weapon reloads itself [at an improved rate] over time,\n\nup to double capacity.')
})

it('does not count other words for the same thing', () => {
  expect(
    mark(
      'Kills with this weapon stun enemies for a short time.',
      'Final blows with this weapon stun combatants for an improved time.',
    ),
  ).toBe('Final blows with this weapon stun combatants for an [improved] time.')
})

it('copes with a text that is missing or the same', () => {
  expect(findNews('', 'All new.')).toEqual([{ text: 'All new.', isNew: true }])
  expect(findNews('The same.', 'The same.')).toEqual([{ text: 'The same.', isNew: false }])
})
