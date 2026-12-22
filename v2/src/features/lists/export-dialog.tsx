import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronDown, Download, SlidersHorizontal } from 'lucide-react'
import { useId, useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { writeBackup } from '../../domain/backup.ts'
import { type ExportOptions, serializeWishlist } from '../../domain/dim/serialize.ts'
import { plural } from '../../domain/labels.ts'
import { contentOf, type ListSession } from '../../storage/session.ts'
import { Checkbox } from '../../ui/checkbox.tsx'
import { cx } from '../../ui/classes.ts'
import { CopyButton } from '../../ui/copy-button.tsx'
import { boxClass, Dialog, DialogActions } from '../../ui/dialog.tsx'
import { DoneButton } from '../../ui/done-button.tsx'
import { Notice, noticeActionClass } from '../../ui/notice.tsx'
import { Select } from '../../ui/select.tsx'
import { LinkPanel } from '../publish/link-panel.tsx'
import { accountQuery } from '../publish/publish.ts'
import { DimSteps } from './dim-steps.tsx'
import { downloadText } from './download.ts'
import { RollNotices } from './roll-notices.tsx'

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
      <ExportForm {...props} onClose={() => onOpenChange(false)} />
    </Dialog>
  )
}

const PARTIAL = [
  { value: '0', label: 'Only full matches', short: 'only full matches' },
  { value: '1', label: 'Also with another barrel', short: 'any barrel' },
  { value: '2', label: 'Also with another barrel and magazine', short: 'any barrel and magazine' },
]

type ExportFormProps = Omit<ExportDialogProps, 'open' | 'onOpenChange'> & { onClose: () => void }

function ExportForm({ armory, session, signIn, onClose }: ExportFormProps) {
  const { list, sheets } = useSyncExternalStore(session.subscribe, session.getState)
  const [chosen, setFormat] = useState<Format>(signIn || list.published ? 'link' : 'dim')
  const { data: account, isPending } = useQuery(accountQuery)
  const canPublish = account?.available ?? (isPending && chosen === 'link')
  const format = chosen === 'link' && !canPublish ? 'dim' : chosen

  const content = contentOf({ list, sheets })
  const dim = serializeWishlist(armory, content)
  const isBackup = format === 'backup'
  /** Another file has not been copied or downloaded yet. */
  const version = `${format}-${list.updatedAt}`
  const text = () => (isBackup ? writeBackup(content) : dim.text)
  const setOptions = (options: Partial<ExportOptions>) =>
    session.setDetails({ options: { ...list.options, ...options } })

  const isEmpty = content.rolls.length === 0
  const settings = !isBackup && (
    <Settings options={list.options} onChange={setOptions} duplicates={dim.duplicates} />
  )

  return (
    <>
      <ToggleGroup
        aria-label="Format"
        value={[format]}
        onValueChange={([next]) => next && setFormat(next)}
        className={cx('mt-3 grid gap-2.5 max-sm:gap-2', canPublish ? 'grid-cols-3' : 'grid-cols-2')}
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

      {isEmpty ? (
        <Notice
          look="info"
          className="mt-4"
          actions={
            <Link
              to="/lists/$listId"
              params={{ listId: list.id }}
              onClick={onClose}
              className={noticeActionClass}
            >
              Choose a weapon
            </Link>
          }
        >
          This list has no rolls yet. Pick a perk on any weapon to add the first one.
        </Notice>
      ) : (
        !isBackup && (
          <RollNotices armory={armory} listId={list.id} sheets={sheets} onOpen={onClose} />
        )
      )}

      {format === 'link' ? (
        <LinkPanel
          session={session}
          dim={dim.text}
          backup={() => writeBackup(content)}
          signInFailed={signIn === 'failed'}
        >
          {settings}
        </LinkPanel>
      ) : (
        <>
          <div className={cx(boxClass, 'mt-4')}>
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
          {settings}
          <DialogActions>
            <p className="mr-auto self-center text-note text-quiet max-sm:w-full">
              {plural(content.rolls.length, 'roll')} on {plural(sheets.size, 'weapon')}
              {!isBackup && <br />}
              {!isBackup && plural(dim.lines, 'line')}
            </p>
            <CopyButton key={`copy-${version}`} text={text} disabled={isEmpty} />
            <DoneButton
              key={version}
              icon={Download}
              label="Download"
              done="Downloaded"
              look="primary"
              disabled={isEmpty}
              onClick={() => downloadText(`${list.name}.${isBackup ? 'json' : 'txt'}`, text())}
            />
          </DialogActions>
        </>
      )}
    </>
  )
}

interface SettingsProps {
  options: ExportOptions
  onChange: (options: Partial<ExportOptions>) => void
  /** How many weapons get the rolls of a duplicate. */
  duplicates: number
}

/** The defaults are right for most lists, so the settings stay closed and only say what they are. */
function Settings({ options, onChange, duplicates }: SettingsProps) {
  const summary = [
    PARTIAL[options.partial]!.short,
    options.usageInNotes ? 'PvE and PvP in notes' : 'PvE and PvP left out',
    options.duplicates ? plural(duplicates, 'duplicate') : 'duplicates left out',
  ]
  return (
    <details className="group mt-3 rounded-lg border border-line/80 text-small">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-2 transition-colors hover:bg-ink/4">
        <SlidersHorizontal size={15} aria-hidden className="shrink-0 text-quiet" />
        <span className="font-medium">Options</span>
        <span className="min-w-0 grow truncate text-note text-quiet group-open:invisible">
          {summary.join(', ')}
        </span>
        <ChevronDown
          size={16}
          aria-hidden
          className="shrink-0 text-quiet transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="flex flex-col gap-3.5 px-4 pt-1.5 pb-4">
        <div className="flex items-center justify-between gap-x-4 gap-y-1.5 max-sm:flex-col max-sm:items-stretch">
          <span className="font-medium">Mark drops as good</span>
          <Select
            label="Mark drops as good"
            value={String(options.partial)}
            options={PARTIAL}
            onChange={(value) => onChange({ partial: Number(value) as ExportOptions['partial'] })}
            className="sm:max-w-72"
          />
        </div>
        <Option
          label="Say in the notes what a roll is for"
          checked={options.usageInNotes}
          onChange={(usageInNotes) => onChange({ usageInNotes })}
        >
          DIM only shows the notes of a roll. They then start with “PvE”, “PvP” or your own word.
        </Option>
        <Option
          label="Include duplicate weapons"
          checked={options.duplicates}
          onChange={(value) => onChange({ duplicates: value })}
        >
          Some weapons exist more than once in a release, for example as a holofoil. DIM tells them
          apart, so your rolls are added to each of them.
        </Option>
      </div>
    </details>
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
    <label className="flex items-start justify-between gap-6">
      <span>
        <span className="font-medium">{label}</span>
        {children && (
          <span id={id} className="mt-0.5 block text-note text-pretty text-quiet">
            {children}
          </span>
        )}
      </span>
      <Checkbox
        aria-label={label}
        aria-describedby={children && id}
        checked={checked}
        onChange={({ target }) => onChange(target.checked)}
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
    className="flex flex-col rounded-lg border bg-ink/3 px-3.5 py-3 text-left max-sm:items-center transition-colors hover:border-ink/30 data-pressed:border-transparent data-pressed:picked max-sm:px-2 max-sm:text-center"
  >
    <span className="block text-small font-semibold">{title}</span>
    <span className="mt-0.5 block text-note text-quiet max-sm:sr-only">{children}</span>
  </Toggle>
)
