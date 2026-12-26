import React, { useState } from 'react'
import {
  Dialog, DialogTitle, DialogContent, DialogActions, DialogContentText,
  Button, TextField, Alert, CircularProgress,
} from '@mui/material'

interface ConfirmDestructiveDialogProps {
  open: boolean
  title: string
  targetName: string
  consequence: string
  /** Hard deletes require typing the target name before enabling confirm. */
  requireTypedName?: boolean
  confirmLabel?: string
  loading?: boolean
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

/**
 * UI-007: one confirmation surface for destructive actions. Single-click
 * delete/deactivate/revoke actions used to mutate with no confirmation at all.
 */
export const ConfirmDestructiveDialog: React.FC<ConfirmDestructiveDialogProps> = ({
  open,
  title,
  targetName,
  consequence,
  requireTypedName = false,
  confirmLabel = 'Confirm',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const [typed, setTyped] = useState('')

  const cancel = () => {
    setTyped('')
    onCancel()
  }
  const confirm = async () => {
    setTyped('')
    await onConfirm()
  }

  const blocked = requireTypedName && typed.trim() !== targetName

  return (
    <Dialog open={open} onClose={cancel} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText component="div">
          <strong>{targetName}</strong>
        </DialogContentText>
        <Alert severity="warning" sx={{ mt: 1.5 }}>{consequence}</Alert>
        {requireTypedName && (
          <TextField
            autoFocus
            fullWidth
            size="small"
            sx={{ mt: 2 }}
            label={`Type "${targetName}" to confirm`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        )}
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={cancel} color="inherit" disabled={loading}>Cancel</Button>
        <Button
          onClick={confirm}
          color="error"
          variant="contained"
          disabled={blocked || loading}
          startIcon={loading ? <CircularProgress size={14} /> : undefined}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default ConfirmDestructiveDialog
