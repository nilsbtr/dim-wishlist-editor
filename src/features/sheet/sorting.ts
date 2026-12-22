import { type CollisionDetector, CollisionPriority, CollisionType } from '@dnd-kit/abstract'
import type { Accessibility } from '@dnd-kit/dom'

/** Position in the list. The library's types only know it for some kinds of items. */
const indexOf = (item: object | null) =>
  item && 'sortable' in item ? (item.sortable as { index: number }).index : 0

/**
 * Two cards change places once the edge of the dragged one passes the middle of the other. The
 * library's own rule compares centers, which fails when an open roll is much taller than the rest.
 */
export const passedMiddle: CollisionDetector = ({ droppable, dragOperation }) => {
  const { source, shape, activatorEvent } = dragOperation
  // The arrow keys go from card to card on their own.
  if (activatorEvent instanceof KeyboardEvent) return null
  if (!shape || !droppable.shape) return null
  const steps = indexOf(droppable) - indexOf(source)
  const { top, bottom } = shape.current.boundingRectangle
  const middle = droppable.shape.center.y
  if ((steps > 0 && bottom < middle) || (steps < 0 && top > middle)) return null
  return {
    id: droppable.id,
    // The card that is furthest away wins, so a quick move does not stop halfway.
    value: Math.abs(steps),
    type: CollisionType.Collision,
    priority: CollisionPriority.Normal,
  }
}

/** Rolls and the perks inside them are sorted separately, even though one lies in the other. */
export const sortableKind = (type: string) => ({ type, accept: type, group: type })

const nameOf = (item: { data: object } | null) =>
  item && 'name' in item.data ? String(item.data.name) : ''

/** What screen readers hear while something is moved with the keyboard. */
export const announce: NonNullable<ConstructorParameters<typeof Accessibility>[1]> = {
  screenReaderInstructions: {
    draggable: 'Press Space to pick it up, move it with the arrow keys and press Space to drop it.',
  },
  announcements: {
    dragstart: ({ operation: { source } }) => `Picked up ${nameOf(source)}.`,
    dragover: ({ operation: { source } }) =>
      `${nameOf(source)} is now in place ${indexOf(source) + 1}.`,
    dragend: ({ operation: { source }, canceled }) =>
      canceled
        ? `${nameOf(source)} is back where it was.`
        : `Dropped ${nameOf(source)} in place ${indexOf(source) + 1}.`,
  },
}
