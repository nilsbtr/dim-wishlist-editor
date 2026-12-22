import { type PointerEvent, type SyntheticEvent, useEffect, useRef } from 'react'

const HOLD_MS = 400
/** A finger never stays perfectly still. */
const SLACK = 10

/** Runs an action while a finger rests on an element. Letting go then no longer counts as a tap. */
export function useHold(action: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const start = useRef<[x: number, y: number]>([0, 0])
  const isHeld = useRef(false)
  const stop = () => clearTimeout(timer.current)
  useEffect(() => () => clearTimeout(timer.current), [])

  return {
    onPointerDown: ({ pointerType, clientX, clientY }: PointerEvent) => {
      isHeld.current = false
      if (pointerType !== 'touch') return
      start.current = [clientX, clientY]
      timer.current = setTimeout(() => {
        isHeld.current = true
        action()
      }, HOLD_MS)
    },
    onPointerMove: ({ clientX, clientY }: PointerEvent) => {
      const [x, y] = start.current
      if (Math.hypot(clientX - x, clientY - y) > SLACK) stop()
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    // The browser has a menu of its own for this.
    onContextMenu: (event: SyntheticEvent) => {
      if (isHeld.current) event.preventDefault()
    },
    onClickCapture: (event: SyntheticEvent) => {
      if (!isHeld.current) return
      isHeld.current = false
      event.preventDefault()
      event.stopPropagation()
    },
  }
}
