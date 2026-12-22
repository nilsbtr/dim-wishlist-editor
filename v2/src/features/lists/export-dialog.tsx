import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useId, useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { writeBackup } from '../../domain/backup.ts'
import { type ExportOptions, serializeWishlist } from '../../domain/dim/serialize.ts'
import { plural } from '../../domain/labels.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { CopyButton } from '../../ui/copy-button.tsx'
import { Dialog, DialogActions } from '../../ui/dialog.tsx'
import { Select } from '../../ui/select.tsx'
import { LinkPanel } from '../publish/link-panel.tsx'
import { accountQuery } from '../publish/publish.ts'
import { DimSteps } from './dim-steps.tsx'
import { downloadText } from './download.ts'

interface ExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  armory: Armory
  session: ListSession
  /** Set when the user comes back from signing in at GitHub. */
  signIn?: 'done' | 'failed' | undefined
}

export function ExportDialog({ open, onOpenChange, ...props }: ExportDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Export “${props.session.getState().list.name}”`}
      wide
    >
      <ExportForm {...props} />
    </Dialog>
  )
}

const PARTIAL = [
  { value: '0', label: 'Only full matches' },
  { value: '1', label: 'Also with another barrel' },
  { value: '2', label: 'Also with another barrel and magazine' },
]

type ExportFormProps = Omit<ExportDialogProps, 'open' | 'onOpenChange'>

function ExportForm({ armory, session, signIn }: ExportFormProps) {
  const { list, sheets } = useSyncExternalStore(session.subscribe, session.getState)
  const [chosen, setFormat] = useState<Format>(signIn || list.published ? 'link' : 'dim')
  const { data: account, isPending } = useQuery(accountQuery)
  const canPublish = account?.available ?? (isPending && chosen === 'link')
  const format = chosen === 'link' && !canPublish ? 'dim' : chosen

  const rolls = [...sheets].flatMap(([weapon, entries]) =>
    entries.map((roll) => ({ ...roll, weapon })),
  )
  const content = { ...list, rolls }
  const dim = serializeWishlist(armory, content)
  const isBackup = format === 'backup'
  const text = () => (isBackup ? writeBackup(content) : dim.text)
  const setOptions = (options: Partial<ExportOptions>) =>
    session.setDetails({ options: { ...list.options, ...options } })

  return (
    <>
      <ToggleGroup
        aria-label="Format"
        value={[format]}
        onValueChange={([next]) => next && setFormat(next)}
        className={cx('mt-5 grid gap-2.5', canPublish ? 'grid-cols-3' : 'grid-cols-2')}
      >
        <FormatCard value="dim" title="File for DIM">
          Load it there by hand.
        </FormatCard>
        {canPublish && (
          <FormatCard value="link" title="Link for DIM">
            Stays the same after updates.
          </FormatCard>
        )}
        <FormatCard value="backup" title="Backup">
          For this editor, with everything.
        </FormatCard>
      </ToggleGroup>

      {!isBackup && (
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
        </>
      )}
      <p className="mt-5 text-small text-quiet">
        {plural(rolls.length, 'roll')} on {plural(sheets.size, 'weapon')}
        {!isBackup && dim.duplicates > 0 && ` and ${plural(dim.duplicates, 'duplicate')}`}
        {!isBackup && `, ${plural(dim.lines, 'line')}`}
      </p>
      {format === 'link' ? (
        <LinkPanel
          session={session}
          dim={dim.text}
          backup={() => writeBackup(content)}
          signInFailed={signIn === 'failed'}
        />
      ) : (
        <>
          <div className="mt-4 rounded-lg border bg-well p-4 text-small">
            {isBackup ? (
              <p className="text-pretty text-quiet">
                Your wishlists are only saved in this browser. A backup also keeps the order of
                perks and the export settings.
              </p>
            ) : (
              <DimSteps>
                <li>Choose this file. Matching drops get a thumbs-up, trash gets a thumbs-down.</li>
              </DimSteps>
            )}
          </div>
          <DialogActions>
            <CopyButton text={text} />
            <Button
              look="primary"
              disabled={rolls.length === 0}
              onClick={() => downloadText(`${list.name}.${isBackup ? 'json' : 'txt'}`, text())}
            >
              <Download size={16} />
              Download
            </Button>
          </DialogActions>
        </>
      )}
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

type Format = 'dim' | 'link' | 'backup'

interface FormatCardProps {
  value: Format
  title: string
  children: string
}

const FormatCard = ({ value, title, children }: FormatCardProps) => (
  <Toggle
    value={value}
    className="rounded-lg border px-4 py-3 text-left max-sm:px-3 max-sm:text-center transition-colors hover:border-ink/30 data-pressed:border-accent-ink data-pressed:bg-accent/10"
  >
    <span className="block text-small font-semibold">{title}</span>
    <span className="mt-0.5 block text-note text-quiet max-sm:sr-only">{children}</span>
  </Toggle>
)
