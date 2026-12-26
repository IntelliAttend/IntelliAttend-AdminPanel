/**
 * Answer-space panel: ruled answer lines and bordered answer boxes.
 *
 * Both are optional and can coexist; the panel appears for any type whose
 * registry row sets `answerSpace`.
 */
import {
  Box,
  Button,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Eraser, Plus } from 'lucide-react'
import { findNode, nodeAttrs, removeNodeAt } from '../../../design/contentNodes'
import type { PaperQuestionDraft } from '../../../design/paperContent'
import { patchNodeAttrs } from './panelUtils'

interface AnswerSpacePanelProps {
  question: PaperQuestionDraft
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

export default function AnswerSpacePanel({ question, editable, onUpdate }: AnswerSpacePanelProps) {
  const hasLines = Boolean(findNode(question.content, 'iaAnswerLines'))
  const hasBox = Boolean(findNode(question.content, 'iaAnswerBox'))
  const lineAttrs = nodeAttrs(question.content, 'iaAnswerLines')
  const boxAttrs = nodeAttrs(question.content, 'iaAnswerBox')

  const saveLines = (extra: Record<string, unknown>) =>
    onUpdate(patchNodeAttrs(question, 'iaAnswerLines', { ...lineAttrs, ...extra }))
  const saveBox = (extra: Record<string, unknown>) =>
    onUpdate(patchNodeAttrs(question, 'iaAnswerBox', { ...boxAttrs, ...extra }))

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
          Answer space
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Where students write their answer.
        </Typography>
      </Stack>

      {hasLines ? (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 1 }}>
          <TextField
            size="small"
            type="number"
            label="Lines"
            value={Number(lineAttrs.lines) || 3}
            disabled={!editable}
            inputProps={{ min: 1, max: 30 }}
            onChange={(event) => saveLines({ lines: Math.max(1, Math.min(30, Number(event.target.value) || 3)) })}
            sx={{ width: { xs: '100%', sm: 100 } }}
          />
          <TextField
            size="small"
            type="number"
            label="Spacing (mm)"
            value={Number(lineAttrs.spacing_mm) || 8}
            disabled={!editable}
            inputProps={{ min: 4, max: 20 }}
            onChange={(event) => saveLines({ spacing_mm: Math.max(4, Math.min(20, Number(event.target.value) || 8)) })}
            sx={{ width: { xs: '100%', sm: 130 } }}
          />
          <TextField
            size="small"
            label="Label (optional)"
            value={String(lineAttrs.label ?? '')}
            disabled={!editable}
            onChange={(event) => saveLines({ label: event.target.value })}
            sx={{ flex: 1 }}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={lineAttrs.ruled !== false}
                disabled={!editable}
                onChange={(event) => saveLines({ ruled: event.target.checked })}
              />
            }
            label={<Typography variant="caption">Ruled</Typography>}
          />
          {editable ? (
            <Tooltip title="Remove answer lines">
              <IconButton
                size="small"
                aria-label="Remove answer lines"
                onClick={() => onUpdate({ content: removeNodeAt(question.content, 'iaAnswerLines', 0) })}
              >
                <Eraser size={15} />
              </IconButton>
            </Tooltip>
          ) : null}
        </Stack>
      ) : editable ? (
        <Button
          size="small"
          startIcon={<Plus size={15} />}
          sx={{ textTransform: 'none', mb: 1 }}
          onClick={() => saveLines({})}
        >
          Add answer lines
        </Button>
      ) : null}

      {hasBox ? (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
          <TextField
            size="small"
            type="number"
            label="Box height (mm)"
            value={Number(boxAttrs.height_mm) || 40}
            disabled={!editable}
            inputProps={{ min: 10, max: 200 }}
            onChange={(event) => saveBox({ height_mm: Math.max(10, Math.min(200, Number(event.target.value) || 40)) })}
            sx={{ width: { xs: '100%', sm: 150 } }}
          />
          <TextField
            select
            size="small"
            label="Guide"
            value={String(boxAttrs.guide ?? 'none')}
            disabled={!editable}
            onChange={(event) => saveBox({ guide: event.target.value })}
            sx={{ width: { xs: '100%', sm: 130 } }}
          >
            <MenuItem value="none">None</MenuItem>
            <MenuItem value="grid">Grid</MenuItem>
            <MenuItem value="dots">Dots</MenuItem>
          </TextField>
          <TextField
            size="small"
            label="Label (optional)"
            value={String(boxAttrs.label ?? '')}
            disabled={!editable}
            onChange={(event) => saveBox({ label: event.target.value })}
            sx={{ flex: 1 }}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={boxAttrs.border !== false}
                disabled={!editable}
                onChange={(event) => saveBox({ border: event.target.checked })}
              />
            }
            label={<Typography variant="caption">Border</Typography>}
          />
          {editable ? (
            <Tooltip title="Remove answer box">
              <IconButton
                size="small"
                aria-label="Remove answer box"
                onClick={() => onUpdate({ content: removeNodeAt(question.content, 'iaAnswerBox', 0) })}
              >
                <Eraser size={15} />
              </IconButton>
            </Tooltip>
          ) : null}
        </Stack>
      ) : editable ? (
        <Button
          size="small"
          startIcon={<Plus size={15} />}
          sx={{ textTransform: 'none' }}
          onClick={() => saveBox({})}
        >
          Add answer box
        </Button>
      ) : null}
    </Box>
  )
}