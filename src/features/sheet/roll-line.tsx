import { useLayoutEffect, useRef, useState } from 'react'

import type { Verdict } from '../../domain/roll.ts'
import { cx } from '../../ui/classes.ts'
import { type Point, STEP, Thread, threadClass, wayPast } from '../../ui/trace.tsx'
import type { RollEditor } from './use-roll-editor.ts'

interface Joint {
  path: string
  ends: [Point, Point]
}

/**
 * Carries the line of the board on to the card of the roll it belongs to. Lies above both, in the
 * element around them.
 */
export function RollLine({ editor }: { editor: RollEditor }) {
  const { active, compared, test, isSorting, columns } = editor
  const { run, settled, match } = test
  const delay = columns.length * STEP
  const tone = match?.roll.verdict === 'trash' ? 'text-trash' : 'text-good'
  if (isSorting) return null
  if (run)
    return settled ? (
      <JointTo
        key={run.id}
        card="[data-mark]"
        row="[data-stop]"
        look={match ? 'solid' : 'broken'}
        delay={delay}
        isRunning={match !== undefined}
        className={match ? tone : 'text-ink'}
      />
    ) : null
  return (
    <>
      <JointTo
        key={active?.id ?? 'new'}
        card="[data-open-roll]"
        row="[data-stop]"
        look="solid"
        delay={delay}
        verdict={active?.verdict}
        className="text-accent-line"
      />
      {compared && (
        <JointTo
          key={compared.id}
          card="[data-compared-roll]"
          row="[data-compared='first']"
          look="ghost"
          delay={0}
          className="text-ink"
        />
      )}
    </>
  )
}

interface JointProps {
  /** Which card it leads to, and which perks it can start at. The last one in view counts. */
  card: string
  row: string
  look: 'solid' | 'broken' | 'ghost'
  delay: number
  /** The light of a test drop goes on to the roll. */
  isRunning?: boolean
  /** Lines of a trash roll have its color. */
  verdict?: Verdict | undefined
  className: string
}

function JointTo(props: JointProps) {
  const { card, row, look, delay, isRunning = false, verdict, className } = props
  const svg = useRef<SVGSVGElement>(null)
  const [joint, setJoint] = useState<Joint>()
  // Without dependencies, because every change of a roll can move one of its ends.
  useLayoutEffect(() => {
    const around = svg.current?.parentElement
    if (!around) return undefined
    const update = () => {
      const next = measure(around, card, row, look === 'ghost')
      setJoint((last) => (last?.path === next?.path ? last : next))
    }
    update()
    const observer = new ResizeObserver(update)
    for (const part of around.querySelectorAll('[data-scroller] > *')) observer.observe(part)
    // Scrolling does not bubble, but it can be caught on its way down.
    around.addEventListener('scroll', update, { capture: true, passive: true })
    return () => {
      observer.disconnect()
      around.removeEventListener('scroll', update, { capture: true })
    }
  })
  return (
    <svg
      ref={svg}
      aria-hidden
      data-verdict={verdict}
      className={cx(threadClass, 'z-4 max-lg:hidden', className)}
    >
      {joint && <Thread {...joint} look={look} delay={delay} isRunning={isRunning} />}
    </svg>
  )
}

/** How far from the edge of a list something has to be, so that it is not about to scroll away. */
const EDGE = 10

function isInView(element: Element) {
  const scroller = element.closest('[data-scroller]')
  if (!scroller) return true
  const list = scroller.getBoundingClientRect()
  const strip = scroller.querySelector('[data-strip]')?.getBoundingClientRect().height ?? 0
  const { top, height } = element.getBoundingClientRect()
  const middle = top + height / 2
  return middle > list.top + strip + EDGE && middle < list.bottom - EDGE
}

function measure(around: Element, card: string, row: string, isGhost: boolean): Joint | undefined {
  const target = around.querySelector(`li${card}, div${card}`)
  // Its first line, with the number.
  const line = target?.querySelector('[data-number]') ?? target
  // The last one can be in a row of columns that is out of view.
  const from = [...around.querySelectorAll(`.perk-row${row}`)].filter(isInView).at(-1)
  const column = from?.closest('[data-column]')
  const board = from?.closest('section')
  if (!target || !line || !from || !column || !board) return undefined
  if (!isInView(line)) return undefined

  const origin = around.getBoundingClientRect()
  const boxOf = (element: Element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect()
    return {
      left: left - origin.left,
      right: right - origin.left,
      top: top - origin.top,
      bottom: bottom - origin.top,
    }
  }
  const middle = ({ top, bottom }: ReturnType<typeof boxOf>) => (top + bottom) / 2
  const [first, own, last] = [boxOf(from), boxOf(column), boxOf(target)]
  const start: Point = [first.right, middle(first)]
  const end: Point = [last.left, middle(boxOf(line))]
  // Columns to the right that the line has to get past.
  const others = [...board.querySelectorAll('[data-column]')]
    .map(boxOf)
    .filter(({ left, top }) => left >= own.right && Math.abs(top - own.top) < 2)
  const next = Math.min(...others.map(({ left }) => left), boxOf(board).right)
  // Halfway between the two panels. Two lines at once lie side by side.
  const gap = (boxOf(board).right + last.left) / 2 - 8 + (isGhost ? 4 : 0)
  return {
    path: wayPast(start, end, [others.length > 0 ? (own.right + next) / 2 : gap, gap], others),
    ends: [start, end],
  }
}
