import { AlertDialog } from '@base-ui/react/alert-dialog'

import { plural } from '../../domain/labels.ts'
import type { Wishlist } from '../../storage/db.ts'
import { Button, buttonClass } from '../../ui/button.tsx'
import { backdropClass, DialogActions } from '../../ui/dialog.tsx'

interface DeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  list: Wishlist
  onDelete: () => void
}

export function DeleteDialog({ open, onOpenChange, list, onDelete }: DeleteDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={backdropClass} />
        <AlertDialog.Viewport className="fixed inset-0 z-50 grid place-items-center p-4">
          <AlertDialog.Popup className="w-full max-w-md rounded-xl border bg-ground p-6 shadow-float outline-none">
            <AlertDialog.Title className="text-lead font-semibold text-balance">
              Delete “{list.name}”?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-1 text-small text-pretty text-quiet">
              {list.rolls > 0
                ? `Its ${plural(list.rolls, 'roll')} on ${plural(list.weapons, 'weapon')} will be gone for good. Export a copy first if you may need them again.`
                : 'It has no rolls yet.'}
              {list.published && ' Its link for DIM keeps working until you remove it on GitHub.'}
            </AlertDialog.Description>
            <DialogActions>
              <AlertDialog.Close className={buttonClass({ look: 'outline' })}>
                Cancel
              </AlertDialog.Close>
              <Button look="danger" onClick={onDelete}>
                Delete wishlist
              </Button>
            </DialogActions>
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
