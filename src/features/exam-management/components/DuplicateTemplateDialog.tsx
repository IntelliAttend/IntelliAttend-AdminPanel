/**
 * Duplicate a template (standard or institution-specific) into a new
 * institution-owned copy with its own name and code.
 */
import { useState } from 'react'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { slugifyCode } from '../types'
import type { DuplicateTemplateInput, ExamTemplate } from '../types'

const CODE_PATTERN = /^[a-z0-9][a-z0-9-_]*$/

export default function DuplicateTemplateDialog({
  template,
  onClose,
  onSubmit,
  submitting,
  error,
}: {
  template: ExamTemplate | null
  onClose: () => void
  onSubmit: (input: DuplicateTemplateInput) => void
  submitting: boolean
  error: string | null
}) {
  const [name, setName] = useState(() => (template ? `${template.name} (copy)` : ''))
  const [code, setCode] = useState(() =>
    template ? slugifyCode(`${template.code}-copy`) : '',
  )

  const valid = Boolean(name.trim()) && Boolean(code.trim()) && CODE_PATTERN.test(code.trim())

  return (
    <Dialog open={Boolean(template)} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>Duplicate template</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <Typography variant="body2" color="text.secondary">
            The copy belongs to your institution and can be edited and archived.
          </Typography>
          <TextField
            label="New name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
          />
          <TextField
            label="New code"
            value={code}
            onChange={(e) => setCode(slugifyCode(e.target.value) || e.target.value.toLowerCase())}
            helperText="Lowercase letters, numbers, hyphen or underscore."
            required
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => valid && onSubmit({ name: name.trim(), code: code.trim() })}
          disabled={submitting || !valid}
          sx={{ textTransform: 'none' }}
        >
          {submitting ? 'Duplicating…' : 'Duplicate'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
