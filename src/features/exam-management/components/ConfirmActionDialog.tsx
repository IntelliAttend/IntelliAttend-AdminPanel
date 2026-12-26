/**
 * Small reusable confirmation dialog for lifecycle transitions that need no
 * extra input: archive, un-archive (restore) and restore-from-Trash.
 */
import type { ReactNode } from 'react'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material'

export default function ConfirmActionDialog({
  open,
  title,
  message,
  confirmLabel,
  confirmColor = 'primary',
  submitting,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel: string
  confirmColor?: 'primary' | 'error' | 'warning' | 'success'
  submitting: boolean
  error: string | null
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>{title}</DialogTitle>
      <DialogContent dividers>
        {error ? (
          <Alert severity="error" sx={{ mb: 1 }}>
            {error}
          </Alert>
        ) : null}
        <Typography variant="body2" component="div">
          {message}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={confirmColor}
          onClick={onConfirm}
          disabled={submitting}
          sx={{ textTransform: 'none' }}
        >
          {submitting ? 'Working…' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
