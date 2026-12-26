/**
 * Create an institution-specific template.
 *
 * Phase 4 records the initial configuration (name, code, description, paper
 * size/orientation). The full visual designer arrives in a later phase, so
 * design_json starts from these typed page settings.
 */
import { useState } from 'react'
import {
  Alert,
  Box,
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
  Typography,
} from '@mui/material'
import { PAPER_SIZES, slugifyCode } from '../types'
import type { CreateTemplateInput, PaperOrientation, PaperSize } from '../types'

const CODE_PATTERN = /^[a-z0-9][a-z0-9-_]*$/

export default function CreateTemplateDialog({
  open,
  onClose,
  onSubmit,
  submitting,
  error,
}: {
  open: boolean
  onClose: () => void
  onSubmit: (input: CreateTemplateInput) => void
  submitting: boolean
  error: string | null
}) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [codeTouched, setCodeTouched] = useState(false)
  const [description, setDescription] = useState('')
  const [size, setSize] = useState<PaperSize>('A4')
  const [orientation, setOrientation] = useState<PaperOrientation>('portrait')
  const [brandingLocked, setBrandingLocked] = useState(true)
  const [touched, setTouched] = useState(false)

  const nameError = touched && !name.trim() ? 'A template name is required.' : null
  const codeError =
    touched && (!code.trim() || !CODE_PATTERN.test(code.trim()))
      ? 'Use lowercase letters, numbers, hyphen or underscore.'
      : null
  const valid = Boolean(name.trim()) && Boolean(code.trim()) && CODE_PATTERN.test(code.trim())

  const submit = () => {
    setTouched(true)
    if (!valid) return
    onSubmit({
      name: name.trim(),
      code: code.trim(),
      description: description.trim() || null,
      schema_version: 1,
      branding_locked: brandingLocked,
      design_json: {
        page: { size, orientation, margins: '20mm' },
        header: { logo_left: true, institution_center: true, logo_right: true },
      },
    })
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>New template</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Template name"
            value={name}
            onChange={(e) => {
              const value = e.target.value
              setName(value)
              if (!codeTouched) setCode(slugifyCode(value))
            }}
            error={Boolean(nameError)}
            helperText={nameError ?? ' '}
            autoFocus
            required
          />
          <TextField
            label="Template code"
            value={code}
            onChange={(e) => {
              setCodeTouched(true)
              setCode(slugifyCode(e.target.value) || e.target.value.toLowerCase())
            }}
            error={Boolean(codeError)}
            helperText={codeError ?? 'Unique within your institution.'}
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
              <InputLabel id="paper-size-label">Paper size</InputLabel>
              <Select
                labelId="paper-size-label"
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
              <InputLabel id="orientation-label">Orientation</InputLabel>
              <Select
                labelId="orientation-label"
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
          <Box>
            <Typography variant="caption" color="text.secondary">
              The visual designer (drag-and-drop, live preview) is not part of this phase.
            </Typography>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={submitting} sx={{ textTransform: 'none' }}>
          {submitting ? 'Creating…' : 'Create template'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
