/**
 * Picture-grid editor: upload pictures, add captions and choose the grid
 * geometry. `artifact_id` is stored; the signed preview URL never is.
 */
import { useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { iaId, nodeAttrs, type IaPictureItem } from '../../../design/contentNodes'
import type { PaperQuestionDraft } from '../../../design/paperContent'
import { apiErrorMessage } from '../../../types'
import { uploadPaperImage } from '../paperUpload'
import ArtifactThumb from './ArtifactThumb'
import { asArray, patchNodeAttrs } from './panelUtils'

interface PictureGridPanelProps {
  question: PaperQuestionDraft
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

export default function PictureGridPanel({ question, editable, onUpdate }: PictureGridPanelProps) {
  const attrs = nodeAttrs(question.content, 'iaPictureGrid')
  const items = asArray<IaPictureItem>(attrs.items)
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const targetRef = useRef<string | null>(null)

  const save = (next: IaPictureItem[], extra: Record<string, unknown> = {}) =>
    onUpdate(patchNodeAttrs(question, 'iaPictureGrid', { items: next, ...extra }))

  const setItem = (index: number, patch: Partial<IaPictureItem>) =>
    save(items.map((item, position) => (position === index ? { ...item, ...patch } : item)))

  const pickImage = (id: string) => {
    targetRef.current = id
    fileRef.current?.click()
  }

  const onFile = async (file: File) => {
    const id = targetRef.current
    const index = items.findIndex((item) => item.id === id)
    if (index < 0) return
    setUploadingId(id)
    setError(null)
    try {
      const uploaded = await uploadPaperImage(file)
      setItem(index, { artifact_id: uploaded.artifactId })
    } catch (uploadError) {
      setError(apiErrorMessage(uploadError, 'The picture could not be uploaded.'))
    } finally {
      setUploadingId(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
          Picture grid
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Each cell prints a picture with its caption.
        </Typography>
      </Stack>
      <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
        <TextField
          size="small"
          type="number"
          label="Columns"
          value={Number(attrs.columns) || 3}
          disabled={!editable}
          inputProps={{ min: 1, max: 6 }}
          onChange={(event) => save(items, { columns: Math.max(1, Math.min(6, Number(event.target.value) || 3)) })}
          sx={{ width: 110 }}
        />
        <TextField
          size="small"
          type="number"
          label="Cell height (mm)"
          value={Number(attrs.item_height_mm) || 28}
          disabled={!editable}
          inputProps={{ min: 10, max: 80 }}
          onChange={(event) =>
            save(items, { item_height_mm: Math.max(10, Math.min(80, Number(event.target.value) || 28)) })
          }
          sx={{ width: 150 }}
        />
      </Stack>
      <Stack spacing={1}>
        {items.map((item, index) => (
          <Stack key={item.id ?? index} direction="row" spacing={1} alignItems="center">
            <Box sx={{ position: 'relative' }}>
              <ArtifactThumb artifactId={item.artifact_id} alt={item.caption} size={44} />
              {editable && item.artifact_id ? (
                <Tooltip title="Remove picture">
                  <IconButton
                    size="small"
                    aria-label={`Remove picture ${index + 1}`}
                    sx={{ position: 'absolute', top: -8, right: -8, bgcolor: 'background.paper' }}
                    onClick={() => setItem(index, { artifact_id: null })}
                  >
                    <X size={12} />
                  </IconButton>
                </Tooltip>
              ) : null}
            </Box>
            <Tooltip title="Upload picture">
              <span>
                <IconButton
                  size="small"
                  aria-label={`Upload picture ${index + 1}`}
                  disabled={!editable || uploadingId !== null}
                  onClick={() => item.id && pickImage(item.id)}
                >
                  {uploadingId === item.id ? <CircularProgress size={14} /> : <ImagePlus size={15} />}
                </IconButton>
              </span>
            </Tooltip>
            <TextField
              size="small"
              fullWidth
              label={`Caption ${index + 1}`}
              value={item.caption ?? ''}
              disabled={!editable}
              onChange={(event) => setItem(index, { caption: event.target.value })}
            />
            {editable ? (
              <Tooltip title="Remove cell">
                <IconButton
                  size="small"
                  aria-label={`Remove cell ${index + 1}`}
                  onClick={() => save(items.filter((_, position) => position !== index))}
                >
                  <Trash2 size={15} />
                </IconButton>
              </Tooltip>
            ) : null}
          </Stack>
        ))}
      </Stack>
      {editable ? (
        <Button
          size="small"
          startIcon={<Plus size={15} />}
          sx={{ textTransform: 'none', mt: 0.75 }}
          onClick={() => save([...items, { id: iaId('pic'), artifact_id: null, caption: '' }])}
        >
          Add picture
        </Button>
      ) : null}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        aria-label="Grid picture"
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