import { RELEASES } from '../../src/domain/releases.ts'
import type { Item, Manifest } from '../manifest.ts'
import { EVENT, FESTIVAL_RELEASE } from '../overrides.ts'
import type { Problems } from '../problems.ts'

/** Events leave their mark in the file name of the icon's watermark. */
const EVENT_MARKS: [prefix: string, event: string][] = [
  ['event_dawning', 'The Dawning'],
  ['event_summer', 'Solstice'],
  ['event_guardian_games', 'Guardian Games'],
  ['event_crimson_days', 'Crimson Days'],
  ['v404_', 'Festival of the Lost'],
  ['v826_rot9', 'Rite of the Nine'],
  ['v736_starburst', 'Into the Light'],
  ['v910_rally', 'Call to Arms'],
]
const FESTIVAL_TAG = 'releases.v400.season'
const MONUMENT = 970
/** Watermarks that name a build, such as `v950_s28_watermark_000_000.v2.png`. */
const BUILD_MARK = /^v(\d{3})_/

export interface Origin {
  release: number
  event: string | undefined
}

export function originOf(m: Manifest, weapon: Item, problems: Problems): Origin {
  const mark =
    m.Icon[weapon.displayProperties.iconHash ?? 0]?.secondaryBackground?.split('/').at(-1) ?? ''
  const label = `${weapon.displayProperties.name} (${weapon.hash})`

  const event = EVENT[weapon.hash] ?? EVENT_MARKS.find(([prefix]) => mark.startsWith(prefix))?.[1]
  if (!event && mark && !BUILD_MARK.test(mark) && !mark.startsWith('mot_'))
    problems.add(`${label} has an unknown watermark: ${mark}`)

  const tag = weapon.traitIds?.find((id) => id.startsWith('releases.'))
  let release: number | undefined
  if (tag === FESTIVAL_TAG) {
    release = FESTIVAL_RELEASE[weapon.hash]
    if (!release)
      problems.add(`${label} is a Festival of the Lost weapon without a year in overrides.ts`)
  } else {
    const build = Number((/v(\d+)/.exec(tag ?? '') ?? BUILD_MARK.exec(mark))?.[1])
    // Build 960 prepared the last update, and its weapons came out with it.
    release = build === 960 ? MONUMENT : build
    if (!RELEASES[release]) problems.add(`${label} comes from an unknown release: ${tag ?? mark}`)
  }
  return { release: release ?? 0, event }
}
