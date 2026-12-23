import { expect, it } from 'vite-plus/test'

import { sayWhoIsHere } from './words.ts'

it('names those who have a name, and counts the others', () => {
  const [alex, kim, nobody] = [{ name: 'Alex' }, { name: 'Kim' }, {}]
  expect(sayWhoIsHere([])).toBe('Only you are here')
  expect(sayWhoIsHere([nobody])).toBe('Somebody is here too')
  expect(sayWhoIsHere([alex])).toBe('Alex is here too')
  expect(sayWhoIsHere([nobody, nobody])).toBe('2 others are here too')
  expect(sayWhoIsHere([nobody, alex])).toBe('Alex and somebody else are here too')
  expect(sayWhoIsHere([alex, kim])).toBe('Alex and Kim are here too')
  expect(sayWhoIsHere([alex, nobody, kim])).toBe('Alex and 2 others are here too')
})
