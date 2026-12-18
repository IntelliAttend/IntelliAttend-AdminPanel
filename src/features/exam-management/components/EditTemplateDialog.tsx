/**
 * Edit an institution template's basic configuration.
 *
 * Phase 4 deliberately exposes only the configuration fields the backend
 * validates today (name, description, page size/orientation, branding lock).
 * The drag-and-drop designer is a later phase.
 */
import { useState } from 'react'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
} from '@mui/material'
import {
  PAPER_SIZES,
  normaliseOrientation,
  normalisePaperSize,
} from '../types'
import type { ExamTemplate, PageDesign, PaperOrientation, PaperSize } from '../types'

export interface EditTemplateFields {
  name?: string
  description?: string | null
  design_json?: PageDesign
  branding_locked?: boolean
}

export default function EditTemplateDialog({
  template,
  onClose,
  onSubmit,
  submitting,
  error,
}: {
  template: ExamTemplate | null
  onClose: () => void
  onSubmit: (fields: EditTemplateFields) => void
  submitting: boolean
  error: string | null
}) {
  const [name, setName] = useState(() => template?.name ?? '')
  const [description, setDescription] = useState(() => template?.description ?? '')
  const [size, setSize] = useState<PaperSize>(() =>
    normalisePaperSize(template?.design_json?.page?.size),
  )
  const [orientation, setOrientation] = useState<PaperOrientation>(() =>
    normaliseOrientation(template?.design_json?.page?.orientation),
  )
  const [brandingLocked, setBrandingLocked] = useState(() => template?.branding_locked ?? true)
  const [touched, setTouched] = useState(false)

  const valid = Boolean(name.trim())

  const submit = () => {
    setTouched(true)
    if (!valid || !template) return
    onSubmit({
      name: name.trim(),
      description: description.trim() || null,
      branding_locked: brandingLocked,
      design_json: {
        ...template.design_json,
        page: {
          ...(template.design_json?.page ?? {}),
          size,
          orientation,
        },
      },
    })
  }

  return (
    <Dialog open={Boolean(template)} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>Edit template details</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Template name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={touched && !name.trim()}
            helperText={touched && !name.trim() ? 'A template name is required.' : ' '}
            autoFocus
            required
          />
          <TextField
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            multiline
            minRows={2}
            maxRows={4}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <FormControl fullWidth>
              <InputLabel id="edit-size-label">Paper size</InputLabel>
              <Select
                labelId="edit-size-label"
                label="Paper size"
                value={size}
                onChange={(e) => setSize(e.target.value as PaperSize)}
              >
                {PAPER_SIZES.map((option) => (
                  <MenuItem key={option} value={option}>
                    {option}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel id="edit-orientation-label">Orientation</InputLabel>
              <Select
                labelId="edit-orientation-label"
                label="Orientation"
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as PaperOrientation)}
              >
                <MenuItem value="portrait">Portrait</MenuItem>
                <MenuItem value="landscape">Landscape</MenuItem>
              </Select>
            </FormControl>
          </Stack>
          <FormControlLabel
            control={
              <Switch checked={brandingLocked} onChange={(e) => setBrandingLocked(e.target.checked)} />
            }
            label="Lock institutional branding"
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={submitting} sx={{ textTransform: 'none' }}>
          {submitting ? 'Saving…' : 'Save changes'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
