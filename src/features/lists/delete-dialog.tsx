import { Download } from 'lucide-react'

import { writeBackup } from '../../domain/backup.ts'
import { plural } from '../../domain/labels.ts'
import type { ListSummary } from '../../storage/overview.ts'
import { contentOf, openSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { Dialog, DialogActions } from '../../ui/dialog.tsx'
import { DoneButton } from '../../ui/done-button.tsx'
import { downloadText } from './download.ts'

interface DeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  list: ListSummary
  onDelete: () => void
}

export function DeleteDialog({ open, onOpenChange, list, onDelete }: DeleteDialogProps) {
  return (
    <Dialog
      alert
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete “${list.name}”?`}
      description={
        <>
          {list.rolls > 0
            ? `Its ${plural(list.rolls, 'roll')} on ${plural(list.weapons, 'weapon')} go with it. Back them up first if you may need them again.`
            : 'It has no rolls yet.'}
          {list.shared === 'owner' &&
            ' The others keep it, and its link goes on working. To end that, stop sharing first, because afterwards nobody can.'}
          {list.shared === 'edit' && ' The others keep it.'}
          {list.published && ' Its link for DIM keeps working until you remove it on GitHub.'}
        </>
      }
    >
      <DialogActions>
        {list.rolls > 0 && (
          <span className="mr-auto">
            <DoneButton
              icon={Download}
              label="Back up"
              done="Backed up"
              look="outline"
              onClick={async () => {
                const session = await openSession(list.id)
                if (session)
                  downloadText(`${list.name}.json`, writeBackup(contentOf(session.getState())))
              }}
            />
          </span>
        )}
        <Button look="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button look="danger" onClick={onDelete}>
          Delete wishlist
        </Button>
      </DialogActions>
    </Dialog>
  )
}
