/**
 * Label-the-diagram editor: one uploaded diagram plus numbered markers placed
 * by percentage coordinates. `artifact_id` is the stored source of truth.
 */
import { useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { iaId, nodeAttrs, type IaLabel } from '../../../design/contentNodes'
import type { PaperQuestionDraft } from '../../../design/paperContent'
import { apiErrorMessage } from '../../../types'
import { uploadPaperImage } from '../paperUpload'
import ArtifactThumb from './ArtifactThumb'
import { asArray, patchNodeAttrs } from './panelUtils'

interface LabelDiagramPanelProps {
  question: PaperQuestionDraft
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

export default function LabelDiagramPanel({ question, editable, onUpdate }: LabelDiagramPanelProps) {
  const attrs = nodeAttrs(question.content, 'iaLabelDiagram')
  const labels = asArray<IaLabel>(attrs.labels)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const save = (nextLabels: IaLabel[], extra: Record<string, unknown> = {}) =>
    onUpdate(patchNodeAttrs(question, 'iaLabelDiagram', { labels: nextLabels, ...extra }))

  const onFile = async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      const uploaded = await uploadPaperImage(file)
      save(labels, { artifact_id: uploaded.artifactId })
    } catch (uploadError) {
      setError(apiErrorMessage(uploadError, 'The diagram could not be uploaded.'))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const addLabel = () => {
    const count = labels.length
    save([
      ...labels,
      {
        id: iaId('lbl'),
        text: '',
        x: 20 + ((count * 17) % 60),
        y: 20 + ((count * 13) % 50),
      },
    ])
  }

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
          Diagram and labels
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Markers print on the diagram; the label bank prints below it.
        </Typography>
      </Stack>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <ArtifactThumb artifactId={typeof attrs.artifact_id === 'string' ? attrs.artifact_id : null} alt="Diagram" size={48} />
        <Tooltip title="Upload diagram">
          <span>
            <IconButton
              size="small"
              aria-label="Upload diagram"
              disabled={!editable || uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? <CircularProgress size={14} /> : <ImagePlus size={16} />}
            </IconButton>
          </span>
        </Tooltip>
        {editable && attrs.artifact_id ? (
          <Tooltip title="Remove diagram">
            <IconButton size="small" aria-label="Remove diagram" onClick={() => save(labels, { artifact_id: null })}>
              <X size={15} />
            </IconButton>
          </Tooltip>
        ) : null}
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={attrs.leader_lines !== false}
              disabled={!editable}
              onChange={(event) => save(labels, { leader_lines: event.target.checked })}
            />
          }
          label={<Typography variant="caption">Leader lines</Typography>}
        />
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={attrs.show_bank !== false}
              disabled={!editable}
              onChange={(event) => save(labels, { show_bank: event.target.checked })}
            />
          }
          label={<Typography variant="caption">Label bank</Typography>}
        />
      </Stack>
      <Stack spacing={0.75}>
        {labels.map((label, index) => (
          <Stack key={label.id ?? index} direction="row" spacing={0.75} alignItems="center">
            <Typography sx={{ width: 18, fontSize: '0.8em', color: 'text.secondary' }}>{index + 1}</Typography>
            <TextField
              size="small"
              label="Label"
              value={label.text}
              disabled={!editable}
              onChange={(event) =>
                save(labels.map((row, position) => (position === index ? { ...row, text: event.target.value } : row)))
              }
              sx={{ flex: 1 }}
            />
            <TextField
              size="small"
              type="number"
              label="X %"
              value={label.x}
              disabled={!editable}
              inputProps={{ min: 0, max: 100 }}
              onChange={(event) =>
                save(
                  labels.map((row, position) =>
                    position === index ? { ...row, x: Math.max(0, Math.min(100, Number(event.target.value) || 0)) } : row,
                  ),
                )
              }
              sx={{ width: 88 }}
            />
            <TextField
              size="small"
              type="number"
              label="Y %"
              value={label.y}
              disabled={!editable}
              inputProps={{ min: 0, max: 100 }}
              onChange={(event) =>
                save(
                  labels.map((row, position) =>
                    position === index ? { ...row, y: Math.max(0, Math.min(100, Number(event.target.value) || 0)) } : row,
                  ),
                )
              }
              sx={{ width: 88 }}
            />
            {editable ? (
              <Tooltip title="Remove label">
                <IconButton
                  size="small"
                  aria-label={`Remove label ${index + 1}`}
                  onClick={() => save(labels.filter((_, position) => position !== index))}
                >
                  <Trash2 size={15} />
                </IconButton>
              </Tooltip>
            ) : null}
          </Stack>
        ))}
      </Stack>
      {editable ? (
        <Button size="small" startIcon={<Plus size={15} />} sx={{ textTransform: 'none', mt: 0.75 }} onClick={addLabel}>
          Add label
        </Button>
      ) : null}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        aria-label="Diagram image"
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