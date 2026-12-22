import { type CollisionDetector, CollisionPriority, CollisionType } from '@dnd-kit/abstract'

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
