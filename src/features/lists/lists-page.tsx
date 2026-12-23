import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { FolderOpen, Plus, Upload } from 'lucide-react'
import { useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import type { Wishlist } from '../../storage/db.ts'
import { type ListSummary, useOverview } from '../../storage/overview.ts'
import {
  createList,
  deleteList,
  duplicateList,
  type ListSession,
  openSession,
} from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'
import { Logo } from '../../ui/logo.tsx'
import { Notice } from '../../ui/notice.tsx'
import { Backdrop, EmptyState } from '../../ui/surfaces.tsx'
import { notify, Toaster } from '../../ui/toaster.tsx'
import { SIGN_IN_FAILED } from '../publish/publish.ts'
import { ShareWindow } from '../share/share-window.tsx'
import { PageButtons } from '../shell/page-buttons.tsx'
import { SaveWarning } from '../shell/save-warning.tsx'
import { DeleteDialog } from './delete-dialog.tsx'
import { DetailsDialog } from './details-dialog.tsx'
import { ExportDialog } from './export-dialog.tsx'
import { ImportDialog } from './import-dialog.tsx'
import { ListCard } from './list-card.tsx'

type Task =
  | { kind: 'create' | 'import' }
  | { kind: 'edit'; list: Wishlist }
  | { kind: 'delete'; list: ListSummary }
  | { kind: 'export' | 'share'; session: ListSession }

/** The home page can lead right to the first wishlist. */
const HASHES: Record<string, Task['kind']> = { new: 'create', import: 'import' }

const notSaved = (error: unknown) => {
  console.error('Could not save', error)
  notify('Your browser could not save this. Its storage may be full.')
}

/** Every wishlist in this browser. */
export function ListsPage({ armory }: { armory: Armory }) {
  const lists = useOverview()
  const navigate = useNavigate()
  // Signing in at GitHub normally leads back to a wishlist, unless it took too long.
  const { hash } = useLocation()
  const signInFailed = hash === 'link-failed'
  /** The window on screen. It stays set while the window fades out. */
  const [task, setTask] = useState<Task>()
  const [isOpen, setIsOpen] = useState(false)
  const start = (next: Task) => {
    setTask(next)
    setIsOpen(true)
  }
  const openFor = (kind: Task['kind']) => ({
    open: (isOpen && task?.kind === kind) || HASHES[hash] === kind,
    onOpenChange: (next: boolean) => {
      setIsOpen(next)
      if (HASHES[hash]) void navigate({ to: '.', hash: '', replace: true })
    },
  })

  const open = (id: string, mine?: true) =>
    void navigate({
      to: '/lists/$listId',
      params: { listId: id },
      search: mine ? { mine } : {},
    })
  const sum = (key: 'weapons' | 'rolls') =>
    (lists ?? []).reduce((total, list) => total + list[key], 0)
  const actions = (
    <>
      <Button look="outline" onClick={() => start({ kind: 'import' })}>
        <Upload size={16} /> Import
      </Button>
      <Button look="primary" onClick={() => start({ kind: 'create' })}>
        <Plus size={17} /> New wishlist
      </Button>
    </>
  )

  return (
    <Toaster>
      <div className="sticky top-0 z-30">
        <SaveWarning />
      </div>
      <main className="relative isolate min-h-dvh">
        <Backdrop />
        <div className="mx-auto max-w-6xl px-6 py-10 max-sm:px-4 max-sm:py-7">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-5">
            <div className="flex min-w-0 flex-1 items-center gap-4 max-sm:gap-3">
              <Hint text="Home">
                <Link to="/" aria-label="Home" className="group rounded-xl">
                  <Logo className="size-12 max-sm:size-10" />
                </Link>
              </Hint>
              <div className="min-w-0">
                <h1 className="font-serif text-page font-bold tracking-tight">Wishlists</h1>
                <p className="min-h-6 text-quiet max-sm:text-small">
                  {lists?.length === 0 && 'Your weapon rolls'}
                  {lists && lists.length > 0 && (
                    <>
                      {plural(sum('rolls'), 'roll')}
                      <span className="max-sm:sr-only"> on {plural(sum('weapons'), 'weapon')}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            {/* An empty page offers them in its middle. */}
            {lists?.length !== 0 && (
              <div className="flex gap-2.5 max-sm:order-last max-sm:w-full max-sm:*:flex-1 max-sm:*:justify-center">
                {actions}
              </div>
            )}
            <PageButtons
              className={cx('max-sm:-mr-2', lists?.length !== 0 && 'sm:border-l sm:pl-2.5')}
            />
          </div>

          {signInFailed && (
            <Notice look="error" className="mt-6">
              {SIGN_IN_FAILED}
            </Notice>
          )}
          {lists?.length === 0 && (
            <div className="sheen mt-9 animate-rise border-dashed">
              <EmptyState icon={FolderOpen} title="No wishlists yet" actions={actions}>
                Start a new one and pick the perks you are after, or import a list you already use
                in DIM.
              </EmptyState>
            </div>
          )}
          {lists && lists.length > 0 && (
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {lists.map((list, index) => (
                <li
                  key={list.id}
                  className="animate-rise"
                  style={{ animationDelay: `${60 + Math.min(index, 9) * 45}ms` }}
                >
                  <ListCard
                    armory={armory}
                    list={list}
                    onEdit={() => start({ kind: 'edit', list })}
                    onShare={() =>
                      void openSession(list.id).then(
                        (session) => session && start({ kind: 'share', session }),
                      )
                    }
                    onDuplicate={() =>
                      void duplicateList(list.id)
                        .then((copy) => copy && notify(`\u201C${copy.name}\u201D added`))
                        .catch(notSaved)
                    }
                    onExport={() =>
                      void openSession(list.id).then(
                        (session) => session && start({ kind: 'export', session }),
                      )
                    }
                    onDelete={() => start({ kind: 'delete', list })}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <DetailsDialog
          {...openFor('create')}
          onSave={({ name, description }) =>
            void createList(name, { description })
              .then(({ id }) => open(id))
              .catch(notSaved)
          }
        />
        <ImportDialog {...openFor('import')} armory={armory} onImported={(id) => open(id, true)} />
        {task?.kind === 'edit' && (
          <DetailsDialog
            {...openFor('edit')}
            details={task.list}
            onSave={(details) =>
              void openSession(task.list.id).then((session) => session?.setDetails(details))
            }
          />
        )}
        {task?.kind === 'delete' && (
          <DeleteDialog
            {...openFor('delete')}
            list={task.list}
            onDelete={() => {
              setIsOpen(false)
              const { id, name } = task.list
              void deleteList(id)
                .then((restore) =>
                  notify(`\u201C${name}\u201D deleted`, () => void restore().catch(notSaved)),
                )
                .catch(notSaved)
            }}
          />
        )}
        {task?.kind === 'share' && (
          <ShareWindow {...openFor('share')} armory={armory} session={task.session} />
        )}
        {task?.kind === 'export' && (
          <ExportDialog {...openFor('export')} armory={armory} session={task.session} />
        )}
      </main>
    </Toaster>
  )
}
