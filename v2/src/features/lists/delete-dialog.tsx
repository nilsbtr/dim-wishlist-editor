import { plural } from '../../domain/labels.ts'
import type { Wishlist } from '../../storage/db.ts'
import { Button } from '../../ui/button.tsx'
import { Dialog, DialogActions } from '../../ui/dialog.tsx'

interface DeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  list: Wishlist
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
            ? `Its ${plural(list.rolls, 'roll')} on ${plural(list.weapons, 'weapon')} will be gone for good. Export a copy first if you may need them again.`
            : 'It has no rolls yet.'}
          {list.published && ' Its link for DIM keeps working until you remove it on GitHub.'}
        </>
      }
    >
      <DialogActions>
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
