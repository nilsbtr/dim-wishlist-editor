import type { Armory } from '../../domain/armory.ts'
import type { ImportedList } from '../../domain/backup.ts'
import type { ImportJob } from './import.worker.ts'

/** Reads a wish list or a backup without blocking the page. Undefined if it is neither. */
export function readInWorker(armory: Armory, text: string) {
  const worker = new Worker(new URL('import.worker.ts', import.meta.url), { type: 'module' })
  return new Promise<ImportedList | undefined>((resolve, reject) => {
    worker.addEventListener('message', ({ data }: MessageEvent<ImportedList | undefined>) =>
      resolve(data),
    )
    worker.addEventListener('error', ({ message }) => reject(new Error(message)))
    const job: ImportJob = { catalog: armory.catalog, data: armory.data, text }
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- not a window
    worker.postMessage(job)
  }).finally(() => worker.terminate())
}

/** A link to a file's page on GitHub becomes a link to the file itself. */
export const toRawUrl = (url: string) =>
  url.replace(
    /^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\//,
    'https://raw.githubusercontent.com/$1/',
  )
