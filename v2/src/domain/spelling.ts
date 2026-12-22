import { toWords } from './text.ts'

/** In shorter words one letter more or less already makes another word. */
const MIN_LETTERS = 5

/** Whether one letter too many, missing, wrong or swapped is all that differs. */
export function isOneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let start = 0
  while (start < a.length && a[start] === b[start]) start += 1
  const [restA, restB] = [a.slice(start), b.slice(start)]
  return (
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1) ||
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
  )
}

/** Corrects search texts with the words that something on a weapon is called. */
export class Spelling {
  readonly #words: string[]
  readonly #isShortForm: (word: string) => boolean

  constructor(words: Iterable<string>, isShortForm: (word: string) => boolean) {
    this.#words = [...new Set(words)].toSorted((a, b) => a.length - b.length)
    this.#isShortForm = isShortForm
  }

  /** The text with one slip per word corrected, or undefined if there is nothing to correct. */
  correct(text: string): string | undefined {
    let isChanged = false
    const parts = text.split('+').map((part) => {
      const words = toWords(part)
      for (let index = 0; index < words.length; index += 1) {
        const word = words[index]!
        if (this.#isKnown(word)) continue
        const fixed = this.#fix(words, index)
        if (!fixed) return undefined
        words.splice(fixed.at, fixed.count, ...fixed.words)
        index = fixed.at + fixed.words.length - 1
        isChanged = true
      }
      return words.join(' ')
    })
    return isChanged && parts.every((part) => part !== undefined)
      ? parts.filter(Boolean).join(' + ')
      : undefined
  }

  #isKnown(word: string) {
    return this.#isShortForm(word) || this.#words.some((known) => known.startsWith(word))
  }

  /** What to put in the place of which words. */
  #fix(words: string[], index: number) {
    const word = words[index]!
    // "fate bringer"
    for (const at of [index - 1, index]) {
      const joined = at >= 0 && words[at + 1] !== undefined && words[at]! + words[at + 1]!
      if (joined && this.#isKnown(joined)) return { at, count: 2, words: [joined] }
    }
    if (word.length < MIN_LETTERS) return undefined
    const similar =
      this.#words.find((known) => isOneOff(word, known)) ??
      // Not typed to its end yet.
      this.#words.find(
        (known) =>
          known.length > word.length &&
          [0, -1, 1].some((more) => isOneOff(word, known.slice(0, word.length + more))),
      )
    if (similar) return { at: index, count: 1, words: [similar] }
    // "killclip"
    for (let cut = 3; cut <= word.length - 3; cut += 1) {
      const halves = [word.slice(0, cut), word.slice(cut)]
      if (halves.every((half) => this.#words.includes(half)))
        return { at: index, count: 1, words: halves }
    }
    return undefined
  }
}
