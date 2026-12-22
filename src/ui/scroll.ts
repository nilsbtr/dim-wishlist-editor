/**
 * Brings an element into view, without the way there for players who asked for less motion. Returns
 * nothing on purpose: newer browsers answer with a promise, which an effect must not return.
 */
export function scrollTo(element: Element | null | undefined, block: ScrollLogicalPosition) {
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
  element?.scrollIntoView({ block, inline: 'nearest', behavior: isCalm ? 'instant' : 'smooth' })
}
