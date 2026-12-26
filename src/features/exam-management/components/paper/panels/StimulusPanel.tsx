/**
 * Stimulus panel (comprehension / case study / source-based).
 *
 * The passage itself is edited inline in the question editor, because
 * `iaStimulus` is a real container node. This panel controls the stimulus
 * title, optional image and layout.
 */
import { useRef, useState } from 'react'
import {
  Alert,
  Box,
  CircularProgress,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { ImagePlus, X } from 'lucide-react'
import { nodeAttrs } from '../../../design/contentNodes'
import type { PaperQuestionDraft } from '../../../design/paperContent'
import { apiErrorMessage } from '../../../types'
import { uploadPaperImage } from '../paperUpload'
import ArtifactThumb from './ArtifactThumb'
import { patchNodeAttrs } from './panelUtils'

interface StimulusPanelProps {
  question: PaperQuestionDraft
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

export default function StimulusPanel({ question, editable, onUpdate }: StimulusPanelProps) {
  const attrs = nodeAttrs(question.content, 'iaStimulus')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const save = (extra: Record<string, unknown>) =>
    onUpdate(patchNodeAttrs(question, 'iaStimulus', { ...attrs, ...extra }))

  const onFile = async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      const uploaded = await uploadPaperImage(file)
      save({ artifact_id: uploaded.artifactId })
    } catch (uploadError) {
      setError(apiErrorMessage(uploadError, 'The stimulus image could not be uploaded.'))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
          Stimulus
        </Typography>
        <Typography variant="caption" color="text.secondary">
          The passage is typed directly inside the box above.
        </Typography>
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 1 }}>
        <TextField
          size="small"
          label="Title (optional)"
          value={String(attrs.title ?? '')}
          disabled={!editable}
          onChange={(event) => save({ title: event.target.value })}
          sx={{ flex: 1 }}
        />
        <TextField
          select
          size="small"
          label="Columns"
          value={Number(attrs.columns) === 2 ? 2 : 1}
          disabled={!editable}
          onChange={(event) => save({ columns: Number(event.target.value) })}
          sx={{ width: { xs: '100%', sm: 120 } }}
        >
          <MenuItem value={1}>One column</MenuItem>
          <MenuItem value={2}>Two columns</MenuItem>
        </TextField>
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={attrs.bordered !== false}
              disabled={!editable}
              onChange={(event) => save({ bordered: event.target.checked })}
            />
          }
          label={<Typography variant="caption">Border</Typography>}
        />
      </Stack>
      <Stack direction="row" spacing={1} alignItems="center">
        <ArtifactThumb artifactId={typeof attrs.artifact_id === 'string' ? attrs.artifact_id : null} alt="Stimulus" size={48} />
        <Tooltip title="Upload stimulus image">
          <span>
            <IconButton
              size="small"
              aria-label="Upload stimulus image"
              disabled={!editable || uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? <CircularProgress size={14} /> : <ImagePlus size={16} />}
            </IconButton>
          </span>
        </Tooltip>
        {editable && attrs.artifact_id ? (
          <Tooltip title="Remove stimulus image">
            <IconButton size="small" aria-label="Remove stimulus image" onClick={() => save({ artifact_id: null })}>
              <X size={15} />
            </IconButton>
          </Tooltip>
        ) : null}
      </Stack>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        aria-label="Stimulus image"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void onFile(file)
        }}
      />
      {error ? (
        <Alert severity="warning" sx={{ mt: 1 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      ) : null}
    </Box>
  )
}