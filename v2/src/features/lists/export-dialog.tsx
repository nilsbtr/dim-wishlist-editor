import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { Check, Copy, Download } from 'lucide-react'
import { useId, useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { writeBackup } from '../../domain/backup.ts'
import { type ExportOptions, serializeWishlist } from '../../domain/dim/serialize.ts'
import { plural } from '../../domain/labels.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { Dialog, DialogActions } from '../../ui/dialog.tsx'
import { Select } from '../../ui/select.tsx'
import { downloadText } from './download.ts'

interface ExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  armory: Armory
  session: ListSession
}

export function ExportDialog({ open, onOpenChange, armory, session }: ExportDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Export “${session.getState().list.name}”`}
      wide
    >
      <ExportForm armory={armory} session={session} />
    </Dialog>
  )
}

const PARTIAL = [
  { value: '0', label: 'Only full matches' },
  { value: '1', label: 'Also with another barrel' },
  { value: '2', label: 'Also with another barrel and magazine' },
]

function ExportForm({ armory, session }: { armory: Armory; session: ListSession }) {
  const { list, sheets } = useSyncExternalStore(session.subscribe, session.getState)
  const [format, setFormat] = useState<'dim' | 'backup'>('dim')
  const [copied, setCopied] = useState(false)

  const rolls = [...sheets].flatMap(([weapon, entries]) =>
    entries.map((roll) => ({ ...roll, weapon })),
  )
  const content = { ...list, rolls }
  const dim = serializeWishlist(armory, content)
  const isDim = format === 'dim'
  const text = isDim ? dim.text : writeBackup(content)
  const setOptions = (options: Partial<ExportOptions>) =>
    session.setDetails({ options: { ...list.options, ...options } })

  return (
    <>
      <ToggleGroup
        aria-label="Format"
        value={[format]}
        onValueChange={([next]) => next && setFormat(next)}
        className="mt-5 grid grid-cols-2 gap-2.5"
      >
        <FormatCard value="dim" title="For DIM">
          A text file that DIM can load.
        </FormatCard>
        <FormatCard value="backup" title="Backup">
          Everything, to import it here again.
        </FormatCard>
      </ToggleGroup>

      {isDim ? (
        <>
          <div className="mt-5 flex items-center justify-between gap-4">
            <span className="text-small font-medium">Mark drops as good</span>
            <Select
              label="Mark drops as good"
              value={String(list.options.partial)}
              options={PARTIAL}
              onChange={(value) =>
                setOptions({ partial: Number(value) as ExportOptions['partial'] })
              }
              className="max-w-72"
            />
          </div>
          <Option
            label="Start notes with the use, such as “PvE”"
            checked={list.options.usageInNotes}
            onChange={(usageInNotes) => setOptions({ usageInNotes })}
          />
          <Option
            label="Include duplicate weapons"
            checked={list.options.duplicates}
            onChange={(duplicates) => setOptions({ duplicates })}
          >
            Some weapons exist more than once in a release, for example as a holofoil. DIM tells
            them apart, so your rolls are added to each of them.
          </Option>
          <div className="mt-5 rounded-lg border bg-well p-4 text-small">
            <p className="font-medium">Load it in DIM</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4.5 text-quiet marker:text-quiet">
              <li>
                Open DIM’s settings and go to <b className="font-medium text-ink">Wish List</b>.
              </li>
              <li>Choose this file. Matching drops get a thumbs-up, trash gets a thumbs-down.</li>
            </ol>
          </div>
        </>
      ) : (
        <p className="mt-5 rounded-lg border bg-well p-4 text-small text-pretty text-quiet">
          Your wishlists are only saved in this browser. A backup also keeps the order of perks and
          the export settings.
        </p>
      )}

      <p className="mt-5 text-small text-quiet">
        {plural(rolls.length, 'roll')} on {plural(sheets.size, 'weapon')}
        {isDim && dim.duplicates > 0 && ` and ${plural(dim.duplicates, 'duplicate')}`}
        {isDim && `, ${plural(dim.lines, 'line')}`}
      </p>
      <DialogActions>
        <Button
          look="outline"
          onClick={() =>
            void navigator.clipboard.writeText(text).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 2000)
            })
          }
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button
          look="primary"
          disabled={rolls.length === 0}
          onClick={() => downloadText(`${list.name}.${isDim ? 'txt' : 'json'}`, text)}
        >
          <Download size={16} />
          Download
        </Button>
      </DialogActions>
    </>
  )
}

interface OptionProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  /** Explains it, if the label is not enough. */
  children?: string
}

function Option({ label, checked, onChange, children }: OptionProps) {
  const id = useId()
  return (
    <label className="mt-3 flex items-start justify-between gap-6 text-small">
      <span>
        <span className="font-medium">{label}</span>
        {children && (
          <span id={id} className="mt-0.5 block text-note text-pretty text-quiet">
            {children}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        aria-label={label}
        aria-describedby={children && id}
        checked={checked}
        onChange={({ target }) => onChange(target.checked)}
        className="mt-px size-4.5 shrink-0 accent-accent"
      />
    </label>
  )
}

interface FormatCardProps {
  value: 'dim' | 'backup'
  title: string
  children: string
}

const FormatCard = ({ value, title, children }: FormatCardProps) => (
  <Toggle
    value={value}
    className="rounded-lg border px-4 py-3 text-left transition-colors hover:border-ink/30 data-pressed:border-accent-ink data-pressed:bg-accent/10"
  >
    <span className="block text-small font-semibold">{title}</span>
    <span className="mt-0.5 block text-note text-quiet">{children}</span>
  </Toggle>
)
