/**
 * Confirmation for archiving an institution template. Standard templates are
 * never archivable, so this dialog is only reachable for institution ones.
 */
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material'
import type { ExamTemplate } from '../types'

export default function ArchiveTemplateDialog({
  template,
  onClose,
  onConfirm,
  submitting,
  error,
}: {
  template: ExamTemplate | null
  onClose: () => void
  onConfirm: () => void
  submitting: boolean
  error: string | null
}) {
  return (
    <Dialog open={Boolean(template)} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>Archive template</DialogTitle>
      <DialogContent dividers>
        {error ? (
          <Alert severity="error" sx={{ mb: 1 }}>
            {error}
          </Alert>
        ) : null}
        <Typography variant="body2">
          Archive <strong>{template?.name}</strong>? Existing papers keep working, but the template
          will no longer be offered for new papers.
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={onConfirm}
          disabled={submitting}
          sx={{ textTransform: 'none' }}
        >
          {submitting ? 'Archiving…' : 'Archive'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
