/**
 * Move a template or question paper to Trash.
 *
 * Nothing is deleted here: the item is soft-deleted and scheduled for permanent
 * removal after the chosen retention period (15 or 30 days). When the item has
 * submitted content (`protected`) the user must tick an extra acknowledgement,
 * which is sent as `force`.
 */
import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material'
import { RETENTION_DAY_OPTIONS, type TrashInput } from '../types'

function scheduledDate(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}

export default function TrashDialog({
  open,
  kind,
  name,
  protectedContent = false,
  submitting,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean
  kind: 'template' | 'paper'
  name: string | null
  protectedContent?: boolean
  submitting: boolean
  error: string | null
  onClose: () => void
  onConfirm: (input: TrashInput) => void
}) {
  const [days, setDays] = useState<number>(30)
  const [acknowledged, setAcknowledged] = useState(false)

  const noun = kind === 'template' ? 'template' : 'question paper'
  const blocked = protectedContent && !acknowledged

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>Move {noun} to Trash</DialogTitle>
      <DialogContent dividers>
        {error ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        ) : null}
        <Typography variant="body2" sx={{ mb: 2 }}>
          Move <strong>{name}</strong> to Trash? It is hidden from the active and archived
          lists but can be restored until it is permanently removed.
        </Typography>
        {protectedContent ? (
          <Alert severity="warning" sx={{ mb: 2 }}>
            This {noun} has submitted content. Moving it to Trash hides it from everyone; the
            submission history is preserved until permanent removal.
            <FormControlLabel
              sx={{ display: 'flex', mt: 1 }}
              control={
                <Checkbox
                  size="small"
                  checked={acknowledged}
                  onChange={(event) => setAcknowledged(event.target.checked)}
                />
              }
              label={
                <Typography variant="body2">
                  I understand this {noun} contains submitted content.
                </Typography>
              }
            />
          </Alert>
        ) : null}
        <FormControl fullWidth size="small" sx={{ mt: 1 }}>
          <TextField
            select
            label="Retention period"
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
          >
            {RETENTION_DAY_OPTIONS.map((option) => (
              <MenuItem key={option} value={option}>
                {option} days
              </MenuItem>
            ))}
          </TextField>
        </FormControl>
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Scheduled permanent deletion:
          </Typography>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {scheduledDate(days)}
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={() => onConfirm({ retention_days: days, force: protectedContent })}
          disabled={submitting || blocked}
          sx={{ textTransform: 'none' }}
        >
          {submitting ? 'Moving…' : 'Move to Trash'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
