/** "Luna's Howl" and "lunas howl", "Häkke" and "hakke" should find each other. */
export function toWords(text: string): string[] {
  return text
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036F'’]/g, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

/** True if every word of the query starts some word of the text, in any order. */
export const matchesWords = (query: string[], text: string[]) =>
  query.every((word) => text.some((candidate) => candidate.startsWith(word)))
