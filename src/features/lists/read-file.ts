import type { Armory } from '../../domain/armory.ts'
import type { ImportedList } from '../../domain/backup.ts'
import { BACKUP_FILE, DIM_FILE } from '../../domain/publication.ts'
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

/** A link to a page on GitHub becomes a link to the file it shows. */
export const toRawUrl = (url: string) =>
  url
    .replace(
      /^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\//,
      'https://raw.githubusercontent.com/$1/',
    )
    .replace(
      /^https:\/\/gist\.github\.com\/([^/]+\/[0-9a-f]+)$/,
      'https://gist.githubusercontent.com/$1/raw',
    )

/** The last part of a link, readable where possible. */
export function nameOfLink(link: string) {
  const name = new URL(link).pathname.split('/').at(-1) || new URL(link).host
  try {
    return decodeURIComponent(name)
  } catch {
    return name
  }
}

/** Loads the text behind a link. */
export async function loadLink(url: string) {
  // Lists published with this editor have a backup next to them, which holds more than DIM needs.
  const folder = url.replace(`/raw/${DIM_FILE}`, '/raw')
  if (/^https:\/\/gist\.githubusercontent\.com\/.+\/raw$/.test(folder)) {
    const backup = await fetch(`${folder}/${BACKUP_FILE}`)
    if (backup.ok) return backup.text()
  }
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} answered with ${response.status}`)
  return response.text()
}
