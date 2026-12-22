import { FileUp, LoaderCircle } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { ImportedList } from '../../domain/backup.ts'
import { plural } from '../../domain/labels.ts'
import { createList, createRoll } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { Dialog, DialogActions } from '../../ui/dialog.tsx'
import { Notice } from '../../ui/notice.tsx'
import { fieldClass } from '../../ui/popup.ts'
import { loadLink, readInWorker, toRawUrl } from './read-file.ts'

interface ImportDialogProps {
  armory: Armory
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: (id: string) => void
}

export function ImportDialog({ open, onOpenChange, ...props }: ImportDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Import a wishlist"
      description="A list for DIM from any source, or a backup from this editor."
      wide
    >
      <ImportForm {...props} />
    </Dialog>
  )
}

type Step =
  | { name: 'choose'; problem?: string }
  | { name: 'reading'; source: string }
  | { name: 'review'; list: ImportedList; title: string }

const NOT_A_LIST = 'There are no rolls in it that this editor can read.'

function ImportForm({ armory, onImported }: Pick<ImportDialogProps, 'armory' | 'onImported'>) {
  const [step, setStep] = useState<Step>({ name: 'choose' })
  const [url, setUrl] = useState('')

  const read = async (source: string, load: () => Promise<string>) => {
    setStep({ name: 'reading', source })
    try {
      const list = await readInWorker(armory, await load())
      const title = list?.name || source.replace(/\.\w+$/, '')
      setStep(
        list && list.rolls.length > 0
          ? { name: 'review', list, title }
          : { name: 'choose', problem: NOT_A_LIST },
      )
    } catch (error) {
      console.error('Import failed', error)
      setStep({ name: 'choose', problem: 'The file could not be loaded. Is the link public?' })
    }
  }
  const readFile = (file: File | undefined) => file && void read(file.name, () => file.text())

  if (step.name === 'reading')
    return (
      <div role="status" className="py-14 text-center text-small">
        <LoaderCircle size={22} className="mx-auto animate-spin text-accent-ink" />
        <p className="mt-3 truncate font-medium">Reading {step.source}</p>
        <p className="animate-rise text-note text-quiet [animation-delay:2s]">
          Large community lists take a few seconds.
        </p>
      </div>
    )
  if (step.name === 'review')
    return <Review {...step} onBack={() => setStep({ name: 'choose' })} onImported={onImported} />

  return (
    <>
      <DropZone onFile={readFile} />
      {step.problem && (
        <Notice look="error" className="mt-3">
          {step.problem}
        </Notice>
      )}
      <form
        className="mt-5"
        onSubmit={(event) => {
          event.preventDefault()
          const link = toRawUrl(url.trim())
          void read(decodeURIComponent(link.split('/').at(-1)!), () => loadLink(link))
        }}
      >
        <label htmlFor="import-url" className="text-small font-medium">
          Or paste a link
        </label>
        <div className="mt-1.5 flex gap-2.5">
          <input
            id="import-url"
            type="url"
            required
            value={url}
            placeholder="https://github.com/…/wishlist.txt"
            onChange={({ target }) => setUrl(target.value)}
            className={cx(fieldClass, 'h-10 min-w-0')}
          />
          <Button type="submit" look="outline">
            Load
          </Button>
        </div>
      </form>
    </>
  )
}

/** The invisible file field covers the whole box, so it takes clicks and dropped files. */
function DropZone({ onFile }: { onFile: (file: File | undefined) => void }) {
  const [over, setOver] = useState(false)
  return (
    <div
      className={cx(
        'relative mt-4 flex flex-col items-center rounded-lg border border-dashed px-6 py-9 text-center transition-colors',
        'has-focus-visible:border-ink hover:border-accent-ink hover:bg-accent/6',
        over && 'border-accent-ink bg-accent/10',
      )}
    >
      <FileUp size={26} className="text-accent-ink" aria-hidden />
      <p className="mt-3 text-small font-medium">Drop a file here or click to choose one</p>
      <p className="mt-0.5 text-note text-quiet">.txt for DIM or .json from this editor</p>
      <input
        type="file"
        accept=".txt,.json,text/plain,application/json"
        aria-label="Wishlist file"
        onDragEnter={() => setOver(true)}
        onDragLeave={() => setOver(false)}
        onChange={({ target }) => onFile(target.files?.[0])}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </div>
  )
}

interface ReviewProps {
  list: ImportedList
  title: string
  onBack: () => void
  onImported: (id: string) => void
}

/** Shows what was found before anything is saved. */
function Review({ list, title, onBack, onImported }: ReviewProps) {
  const [name, setName] = useState(title)
  const [saving, setSaving] = useState(false)
  const { rolls, skipped, unmatched, description, options } = list
  const byWeapon = Map.groupBy(rolls, ({ weapon }) => weapon)

  const save = async () => {
    setSaving(true)
    const sheets = new Map(
      [...byWeapon].map(([weapon, entries]) => [weapon, entries.map((roll) => createRoll(roll))]),
    )
    const { id } = await createList(name.trim() || title, { description, options }, sheets)
    onImported(id)
  }

  return (
    <>
      <p className="mt-4 text-lead font-semibold">
        {plural(rolls.length, 'roll')} on {plural(byWeapon.size, 'weapon')}
      </p>
      <ul className="mt-2 space-y-1.5 text-small text-quiet">
        {skipped.weapon > 0 && (
          <Left count={skipped.weapon}>for items that are not weapons or no longer exist</Left>
        )}
        {skipped.wildcard > 0 && <Left count={skipped.wildcard}>that apply to every weapon</Left>}
        {skipped.format > 0 && <Left count={skipped.format}>in a format DIM does not know</Left>}
        {unmatched > 0 && (
          <li>
            {plural(unmatched, 'roll')} with perks the weapon does not have. They are kept and
            marked.
          </li>
        )}
      </ul>
      <label htmlFor="import-name" className="mt-5 block text-small font-medium">
        Name
      </label>
      <input
        id="import-name"
        value={name}
        maxLength={120}
        onChange={({ target }) => setName(target.value)}
        className={cx(fieldClass, 'mt-1.5 h-10')}
      />
      <DialogActions>
        <Button look="outline" onClick={onBack}>
          Choose another
        </Button>
        <Button look="primary" disabled={saving} onClick={() => void save()}>
          Add wishlist
        </Button>
      </DialogActions>
    </>
  )
}

const Left = ({ count, children }: { count: number; children: ReactNode }) => (
  <li>
    {plural(count, 'line')} left out, {children}.
  </li>
)
