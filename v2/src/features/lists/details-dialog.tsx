import { useId, useRef, useState } from 'react'

import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { Dialog, DialogActions } from '../../ui/dialog.tsx'
import { FieldError } from '../../ui/field-error.tsx'
import { fieldClass } from '../../ui/popup.ts'

interface Details {
  name: string
  description: string
}

interface DetailsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The details of an existing wishlist. A new one starts empty. */
  details?: Details
  onSave: (details: Details) => void
}

export function DetailsDialog({ open, onOpenChange, details, onSave }: DetailsDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={details ? 'Edit details' : 'New wishlist'}
      {...(!details && {
        description: 'A wishlist holds the rolls you want DIM to mark for you. You can have many.',
      })}
    >
      <DetailsForm
        {...(details && { details })}
        onCancel={() => onOpenChange(false)}
        onSave={(next) => {
          onSave(next)
          onOpenChange(false)
        }}
      />
    </Dialog>
  )
}

interface DetailsFormProps {
  details?: Details
  onCancel: () => void
  onSave: (details: Details) => void
}

function DetailsForm({ details, onCancel, onSave }: DetailsFormProps) {
  const id = useId()
  const [name, setName] = useState(details?.name ?? '')
  const [description, setDescription] = useState(details?.description ?? '')
  const field = useRef<HTMLInputElement>(null)
  const [isTried, setIsTried] = useState(false)
  const isMissing = isTried && !name.trim()
  return (
    <form
      noValidate
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault()
        setIsTried(true)
        if (name.trim()) onSave({ name: name.trim(), description: description.trim() })
        else field.current?.focus()
      }}
    >
      <label htmlFor={`${id}-name`} className="text-small font-medium">
        Name
      </label>
      <input
        ref={field}
        id={`${id}-name`}
        value={name}
        required
        aria-invalid={isMissing}
        aria-describedby={isMissing ? `${id}-error` : undefined}
        maxLength={120}
        placeholder="PvE favourites"
        onChange={({ target }) => setName(target.value)}
        className={cx(fieldClass, 'mt-1.5 h-10')}
      />
      {isMissing && <FieldError id={`${id}-error`}>Give your wishlist a name.</FieldError>}
      <label htmlFor={`${id}-text`} className="mt-4 block text-small font-medium">
        Description <span className="font-normal text-quiet">(optional)</span>
      </label>
      <textarea
        id={`${id}-text`}
        value={description}
        rows={3}
        maxLength={500}
        onChange={({ target }) => setDescription(target.value)}
        className={cx(fieldClass, 'mt-1.5 max-h-60 min-h-20 py-2')}
      />
      <DialogActions>
        <Button look="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" look="primary">
          {details ? 'Save' : 'Create wishlist'}
        </Button>
      </DialogActions>
    </form>
  )
}
