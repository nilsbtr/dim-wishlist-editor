/** A piece of a text, and whether the other version of the text lacks it. */
export interface Piece {
  text: string
  isNew: boolean
}

/** Bungie went over some of its words. Those say nothing new. */
const SAME = [
  [/^(kills?|final blows?|enem(y|ies)|targets?|combatants?)$/, 'target'],
  [/^an?$/, 'a'],
] as const

function meaningOf(word: string) {
  const plain = word
    .toLowerCase()
    .replace(/[^a-z0-9%' ]/g, '')
    .trim()
  return SAME.find(([pattern]) => pattern.test(plain))?.[1] ?? plain
}

/** How many words two texts share from each pair of positions on, in the same order. */
function sharedFrom(before: string[], after: string[]) {
  const shared = Array.from({ length: before.length + 1 }, () =>
    Array.from({ length: after.length + 1 }, () => 0),
  )
  for (let b = before.length - 1; b >= 0; b--)
    for (let a = after.length - 1; a >= 0; a--)
      shared[b]![a] =
        before[b] === after[a]
          ? shared[b + 1]![a + 1]! + 1
          : Math.max(shared[b + 1]![a]!, shared[b]![a + 1]!)
  return shared
}

/**
 * Splits a text into what another version of it says too and what is new, word by word. The pieces
 * together are the whole text.
 */
export function findNews(before: string, after: string): Piece[] {
  const wordsOf = (text: string) => text.match(/(final blows?[^\s\w]*|\S+)\s*/gi) ?? []
  const words = wordsOf(after)
  const [old, now] = [wordsOf(before), words].map((all) => all.map(meaningOf)) as [
    string[],
    string[],
  ]
  const shared = sharedFrom(old, now)

  const pieces: Piece[] = []
  let b = 0
  for (const [a, word] of words.entries()) {
    // Words that are gone.
    while (b < old.length && old[b] !== now[a] && shared[b + 1]![a]! >= shared[b]![a + 1]!) b++
    const isNew = b >= old.length || old[b] !== now[a]
    if (!isNew) b++
    const last = pieces.at(-1)
    if (last?.isNew === isNew) last.text += word
    else pieces.push({ text: word, isNew })
  }
  return pieces
}
