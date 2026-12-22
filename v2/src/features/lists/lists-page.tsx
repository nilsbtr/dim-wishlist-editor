import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { FileText, FolderOpen, LayoutGrid, Plus, Target, Upload } from 'lucide-react'
import { useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { Wishlist } from '../../storage/db.ts'
import { useOverview } from '../../storage/overview.ts'
import { createList, deleteList, type ListSession, openSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { Backdrop, EmptyState, StatCard } from '../../ui/surfaces.tsx'
import { SIGN_IN_FAILED } from '../publish/publish.ts'
import { PageButtons } from '../shell/page-buttons.tsx'
import { DeleteDialog } from './delete-dialog.tsx'
import { DetailsDialog } from './details-dialog.tsx'
import { ExportDialog } from './export-dialog.tsx'
import { ImportDialog } from './import-dialog.tsx'
import { ListCard } from './list-card.tsx'

type Task =
  | { kind: 'create' | 'import' }
  | { kind: 'edit' | 'delete'; list: Wishlist }
  | { kind: 'export'; session: ListSession }

/** Every wishlist in this browser. */
export function ListsPage({ armory }: { armory: Armory }) {
  const lists = useOverview()
  const navigate = useNavigate()
  // Signing in at GitHub normally leads back to a wishlist, unless it took too long.
  const signInFailed = useLocation().hash === 'link-failed'
  /** The window on screen. It stays set while the window fades out. */
  const [task, setTask] = useState<Task>()
  const [isOpen, setIsOpen] = useState(false)
  const start = (next: Task) => {
    setTask(next)
    setIsOpen(true)
  }
  const openFor = (kind: Task['kind']) => ({
    open: isOpen && task?.kind === kind,
    onOpenChange: setIsOpen,
  })

  const open = (id: string, mine?: true) =>
    void navigate({
      to: '/lists/$listId',
      params: { listId: id },
      search: mine ? { mine } : {},
    })
  const sum = (key: 'weapons' | 'rolls') => lists?.reduce((total, list) => total + list[key], 0)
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
    <main className="relative isolate min-h-dvh">
      <Backdrop />
      <div className="mx-auto max-w-6xl px-6 py-10 max-sm:px-4 max-sm:py-7">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-5">
          <div className="flex min-w-0 flex-1 items-center gap-4 max-sm:gap-3">
            <Link
              to="/"
              aria-label="Home"
              title="Home"
              className="group emblem grid size-12 shrink-0 place-items-center rounded-xl"
            >
              <span
                aria-hidden
                className="size-9 bg-on-accent transition-transform group-hover:rotate-12 [mask:url(/logo.svg)_center/contain_no-repeat]"
              />
            </Link>
            <div className="min-w-0">
              <h1 className="font-serif text-page font-bold tracking-tight">Wishlists</h1>
              <p className="text-quiet max-sm:hidden">Your collections of weapon rolls</p>
            </div>
          </div>
          <div className="flex gap-2.5 max-sm:order-last max-sm:w-full max-sm:*:flex-1 max-sm:*:justify-center">
            {actions}
          </div>
          <PageButtons className="max-sm:-mr-2 sm:border-l sm:pl-2.5" />
        </div>

        {signInFailed && (
          <p
            role="alert"
            className="mt-6 rounded-lg border border-trash/40 bg-trash/10 px-4 py-3 text-small text-trash"
          >
            {SIGN_IN_FAILED}
          </p>
        )}
        {lists?.length === 0 && (
          <div className="sheen mt-9 animate-rise border-dashed">
            <EmptyState icon={FolderOpen} title="No wishlists yet" actions={actions}>
              Start a new one and pick the perks you are after, or import a list you already use in
              DIM.
            </EmptyState>
          </div>
        )}
        {lists && lists.length > 0 && (
          <>
            <div className="mt-9 grid animate-rise grid-cols-3 gap-4 max-sm:mt-7 max-sm:gap-2.5">
              <StatCard icon={LayoutGrid} tone="amber" label="Wishlists" value={lists.length} />
              <StatCard icon={Target} tone="blue" label="Weapons" value={sum('weapons')} />
              <StatCard icon={FileText} tone="emerald" label="Rolls" value={sum('rolls')} />
            </div>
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
          </>
        )}
      </div>

      <DetailsDialog
        {...openFor('create')}
        onSave={({ name, description }) =>
          void createList(name, { description }).then(({ id }) => open(id))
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
            void deleteList(task.list.id)
          }}
        />
      )}
      {task?.kind === 'export' && (
        <ExportDialog {...openFor('export')} armory={armory} session={task.session} />
      )}
    </main>
  )
}
