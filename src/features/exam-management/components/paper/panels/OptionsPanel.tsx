/**
 * Answer-options panel. Driven by the registry's `options` capability:
 * single, multiple, true/false and assertion–reason all share this editor.
 */
import { useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  IconButton,
  Radio,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { ImagePlus, Plus, Trash2 } from 'lucide-react'
import { newId, type McqOption, type PaperQuestionDraft } from '../../../design/paperContent'
import { apiErrorMessage } from '../../../types'
import { uploadPaperImage } from '../paperUpload'
import ArtifactThumb from './ArtifactThumb'

interface OptionsPanelProps {
  question: PaperQuestionDraft
  mode: 'single' | 'multiple' | 'true_false' | 'assertion_reason'
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

export default function OptionsPanel({ question, mode, editable, onUpdate }: OptionsPanelProps) {
  const multiple = mode === 'multiple'
  const fixed = mode === 'true_false' || mode === 'assertion_reason'
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const targetRef = useRef<number>(-1)

  const setOptions = (options: McqOption[]) => onUpdate({ options })

  const markCorrect = (index: number) => {
    if (multiple) {
      setOptions(
        question.options.map((option, position) =>
          position === index ? { ...option, is_correct: !option.is_correct } : option,
        ),
      )
      return
    }
    setOptions(
      question.options.map((option, position) => ({
        ...option,
        is_correct: position === index,
      })),
    )
  }

  const updateText = (index: number, text: string) => {
    setOptions(question.options.map((option, position) => (position === index ? { ...option, text } : option)))
  }

  const removeOption = (index: number) => {
    setOptions(question.options.filter((_, position) => position !== index))
  }

  const addOption = () => {
    setOptions([...question.options, { id: newId('opt'), text: '', is_correct: false }])
  }

  const pickImage = (index: number) => {
    targetRef.current = index
    fileRef.current?.click()
  }

  const onFile = async (file: File) => {
    const index = targetRef.current
    if (index < 0) return
    setUploadingIndex(index)
    setError(null)
    try {
      const uploaded = await uploadPaperImage(file)
      setOptions(
        question.options.map((option, position) =>
          position === index ? { ...option, artifact_id: uploaded.artifactId } : option,
        ),
      )
    } catch (uploadError) {
      setError(apiErrorMessage(uploadError, 'The picture could not be uploaded.'))
    } finally {
      setUploadingIndex(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
          Answer options
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {multiple ? 'Tick every correct answer.' : 'Select the correct answer.'}
        </Typography>
      </Stack>
      <Stack spacing={0.75}>
        {question.options.map((option, index) => (
          <Stack key={option.id} direction="row" spacing={0.5} alignItems="center">
            <Tooltip title={`Mark option ${String.fromCharCode(97 + index)} correct`}>
              <span>
                {multiple ? (
                  <Checkbox
                    size="small"
                    checked={option.is_correct}
                    disabled={!editable}
                    inputProps={{ 'aria-label': `Mark option ${index + 1} correct` }}
                    onChange={() => markCorrect(index)}
                  />
                ) : (
                  <Radio
                    size="small"
                    checked={option.is_correct}
                    disabled={!editable}
                    inputProps={{ 'aria-label': `Mark option ${index + 1} correct` }}
                    onChange={() => markCorrect(index)}
                  />
                )}
              </span>
            </Tooltip>
            {option.artifact_id ? <ArtifactThumb artifactId={option.artifact_id} alt={option.text} /> : null}
            <TextField
              size="small"
              fullWidth
              value={option.text}
              disabled={!editable}
              placeholder={`Option ${String.fromCharCode(97 + index)}`}
              onChange={(event) => updateText(index, event.target.value)}
            />
            <Tooltip title="Add a picture option">
              <span>
                <IconButton
                  size="small"
                  aria-label={`Add picture to option ${index + 1}`}
                  disabled={!editable || uploadingIndex !== null}
                  onClick={() => pickImage(index)}
                >
                  {uploadingIndex === index ? <CircularProgress size={14} /> : <ImagePlus size={15} />}
                </IconButton>
              </span>
            </Tooltip>
            {!fixed ? (
              <Tooltip title="Remove option">
                <span>
                  <IconButton
                    size="small"
                    aria-label={`Remove option ${index + 1}`}
                    disabled={!editable}
                    onClick={() => removeOption(index)}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
          </Stack>
        ))}
      </Stack>
      {editable && !fixed ? (
        <Button size="small" startIcon={<Plus size={15} />} sx={{ textTransform: 'none', mt: 0.75 }} onClick={addOption}>
          Add option
        </Button>
      ) : null}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        aria-label="Option picture"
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