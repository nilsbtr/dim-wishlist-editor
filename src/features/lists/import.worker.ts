import { Armory } from '../../domain/armory.ts'
import { readWishlistFile } from '../../domain/backup.ts'
import type { Catalog, RollData } from '../../domain/dataset.ts'

export interface ImportJob {
  catalog: Catalog
  data: RollData
  text: string
}

/** Community lists have hundreds of thousands of lines, so they are read off the main thread. */
addEventListener('message', ({ data: { catalog, data, text } }: MessageEvent<ImportJob>) => {
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- not a window
  postMessage(readWishlistFile(new Armory(catalog, data), text))
})
