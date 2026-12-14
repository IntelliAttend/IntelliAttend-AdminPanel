/**
 * Institution field customisation.
 *
 * Edits label/visibility/required for each audience-specific field and saves
 * the merged override into `exam.field_schema`. The setup form re-resolves the
 * schema immediately, so the same universal form adapts without a separate
 * school or college designer.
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
  FormControlLabel,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import type { ExamAudience } from '../types'
import {
  BUILTIN_FIELD_PRESETS,
  type FieldPreset,
} from '../design/examFieldPresets'

type AudienceSchema = Record<ExamAudience, FieldPreset[]>

interface ExamFieldSchemaDialogProps {
  open: boolean
  schema: AudienceSchema
  submitting?: boolean
  error?: string | null
  onClose: () => void
  onSave: (override: Record<string, unknown>) => void
}

function toOverride(schema: AudienceSchema): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const audience of ['school', 'college'] as ExamAudience[]) {
    const entry: Record<string, unknown> = {}
    for (const field of schema[audience]) {
      entry[field.key] = {
        label: field.label,
        visible: field.visible,
        required: field.required,
      }
    }
    out[audience] = entry
  }
  return out
}

export default function ExamFieldSchemaDialog({
  open,
  schema,
  submitting = false,
  error = null,
  onClose,
  onSave,
}: ExamFieldSchemaDialogProps) {
  const [audience, setAudience] = useState<ExamAudience>('school')
  const [draft, setDraft] = useState<AudienceSchema>(schema)

  const update = (key: string, patch: Partial<FieldPreset>) => {
    setDraft((current) => ({
      ...current,
      [audience]: current[audience].map((field) =>
        field.key === key ? { ...field, ...patch } : field,
      ),
    }))
  }

  const coreKeys = new Set(['subject', 'academic_year'])

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Customise examination fields</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Show, hide or relabel the fields students and staff see for each audience.
          Subject and academic year stay visible because an examination cannot be
          created without them.
        </Typography>
        <Tabs
          value={audience}
          onChange={(_event, value: ExamAudience) => setAudience(value)}
          sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          <Tab value="school" label="School" />
          <Tab value="college" label="College / University" />
        </Tabs>
        <Stack spacing={1.25}>
          {draft[audience].map((field) => (
            <Box
              key={field.key}
              sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}
            >
              <TextField
                size="small"
                label="Label"
                value={field.label}
                onChange={(event) => update(field.key, { label: event.target.value })}
                sx={{ flex: 1, minWidth: 180 }}
              />
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={field.visible}
                    disabled={coreKeys.has(field.key)}
                    onChange={(event) => update(field.key, { visible: event.target.checked })}
                  />
                }
                label={<Typography variant="caption">Visible</Typography>}
              />
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={field.required}
                    disabled={coreKeys.has(field.key)}
                    onChange={(event) => update(field.key, { required: event.target.checked })}
                  />
                }
                label={<Typography variant="caption">Required</Typography>}
              />
            </Box>
          ))}
        </Stack>
        <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 2 }}>
          Built-in {audience} fields: {BUILTIN_FIELD_PRESETS[audience].length}. Overrides are
          stored per institution.
        </Typography>
        {error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={submitting}
          onClick={() => onSave(toOverride(draft))}
          sx={{ textTransform: 'none' }}
        >
          {submitting ? 'Saving…' : 'Save fields'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}