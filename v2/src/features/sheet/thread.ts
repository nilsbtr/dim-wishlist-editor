/** Lines that meet between two columns: everything on the left connects to everything on the right. */
export interface Joint {
  /** Height at which the lines from the left come together before they split again. */
  meet: number
  left: number[]
  right: number[]
}

export interface ThreadPiece {
  /** Joint in the gap before this column. */
  joint?: Joint
  /** The column is open. The thread crosses it at this height, between two perks. */
  pass?: number
  /** The thread continues to the right of this column. */
  continues: boolean
}

/** The closest pair of ends decides where the lines meet, which keeps straight lines straight. */
function meetingPoint(left: number[], right: number[]) {
  let [from, to] = [left[0]!, right[0]!]
  for (const a of left)
    for (const b of right) if (Math.abs(a - b) < Math.abs(from - to)) [from, to] = [a, b]
  return (from + to) / 2
}

/**
 * Runs one thread through all chosen perks, from the first to the last column with a choice.
 *
 * @param picked for each column the row numbers of the chosen perks
 * @param rows how many rows the tallest column has
 * @param height of one row in pixels
 */
export function layThread(picked: number[][], rows: number, height: number): ThreadPiece[] {
  const first = picked.findIndex((column) => column.length > 0)
  const last = picked.findLastIndex((column) => column.length > 0)
  const middle = (row: number) => (row + 0.5) * height
  let before: number[] = []

  return picked.map((column, index): ThreadPiece => {
    if (first === -1 || index < first || index > last) return { continues: false }
    const left = before
    const continues = index < last
    if (column.length > 0) {
      const right = column.map(middle)
      before = right
      if (index === first) return { continues }
      return { continues, joint: { left, right, meet: meetingPoint(left, right) } }
    }
    const target = picked
      .slice(index)
      .find((next) => next.length > 0)!
      .map(middle)
    const line = Math.round(meetingPoint(left, target) / height)
    const pass = Math.min(Math.max(line, 0), rows) * height
    before = [pass]
    return { continues, pass, joint: { left, right: [pass], meet: pass } }
  })
}

const RADIUS = 8

/** SVG paths for a joint in a gap of the given width. Each one runs from left to right. */
export function drawJoint({ meet, left, right }: Joint, width: number): string[] {
  const center = width / 2
  const corner = (y: number) => {
    const radius = Math.min(RADIUS, center, Math.abs(meet - y))
    return { radius, toMeet: y + Math.sign(meet - y) * radius }
  }
  return [
    ...left.map((y) => {
      const { radius, toMeet } = corner(y)
      return `M0 ${y}H${center - radius}Q${center} ${y} ${center} ${toMeet}V${meet}`
    }),
    ...right.map((y) => {
      const { radius, toMeet } = corner(y)
      return `M${center} ${meet}V${toMeet}Q${center} ${y} ${center + radius} ${y}H${width}`
    }),
  ]
}

export interface Branch {
  side: 'left' | 'right'
  y: number
  /** The thread comes from above, or goes on below. */
  above: boolean
  below: boolean
}

export interface Spine {
  from: number
  to: number
  branches: Branch[]
}

/**
 * The same thread for narrow screens. Columns are stacked, perks sit left and right of the middle
 * and the thread runs down between them.
 *
 * @param picked for each section the positions of the chosen perks, counted left, right, left...
 * @param sizes how many perks each section has
 * @param label height of the section's label in pixels
 */
export function laySpine(
  picked: number[][],
  sizes: number[],
  label: number,
  height: number,
): (Spine | undefined)[] {
  const first = picked.findIndex((section) => section.length > 0)
  const last = picked.findLastIndex((section) => section.length > 0)
  return picked.map((section, index) => {
    if (first === -1 || index < first || index > last) return undefined
    const at = section.map((position) => label + (Math.floor(position / 2) + 0.5) * height)
    const from = index === first ? Math.min(...at) : 0
    const to = index === last ? Math.max(...at) : label + Math.ceil(sizes[index]! / 2) * height
    const branches = section.map((position, number): Branch => {
      const y = at[number]!
      return { side: position % 2 === 0 ? 'left' : 'right', y, above: y > from, below: y < to }
    })
    return { from, to, branches }
  })
}

export function drawSpine({ from, to, branches }: Spine, width: number): string[] {
  const center = width / 2
  const paths = from < to ? [`M${center} ${from}V${to}`] : []
  for (const { side, y, above, below } of branches) {
    const edge = side === 'left' ? 0 : width
    const turn = center + (side === 'left' ? -RADIUS : RADIUS)
    if (above) paths.push(`M${center} ${y - RADIUS}Q${center} ${y} ${turn} ${y}H${edge}`)
    if (below) paths.push(`M${center} ${y + RADIUS}Q${center} ${y} ${turn} ${y}H${edge}`)
    if (!above && !below) paths.push(`M${center} ${y}H${edge}`)
  }
  return paths
}
