/**
 * Match-the-following editor. Pairs are stored as two lettered columns in an
 * `iaMatching` node; the renderers print them as a table with an answer gap.
 */
import {
  Box,
  Button,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Plus, Trash2 } from 'lucide-react'
import { iaId, nodeAttrs, type IaMatchItem } from '../../../design/contentNodes'
import type { PaperQuestionDraft } from '../../../design/paperContent'
import { asArray, patchNodeAttrs } from './panelUtils'

interface MatchingPanelProps {
  question: PaperQuestionDraft
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

export default function MatchingPanel({ question, editable, onUpdate }: MatchingPanelProps) {
  const attrs = nodeAttrs(question.content, 'iaMatching')
  const left = asArray<IaMatchItem>(attrs.left)
  const right = asArray<IaMatchItem>(attrs.right)
  const rows = Math.max(left.length, right.length)

  const save = (nextLeft: IaMatchItem[], nextRight: IaMatchItem[], extra: Record<string, unknown> = {}) =>
    onUpdate(
      patchNodeAttrs(question, 'iaMatching', {
        left: nextLeft,
        right: nextRight,
        ...extra,
      }),
    )

  const setSide = (side: 'left' | 'right', index: number, text: string) => {
    const list = side === 'left' ? [...left] : [...right]
    while (list.length <= index) list.push({ id: iaId(side === 'left' ? 'l' : 'r'), text: '' })
    list[index] = { ...list[index], text }
    save(side === 'left' ? list : left, side === 'right' ? list : right)
  }

  const addPair = () => {
    save(
      [...left, { id: iaId('l'), text: '' }],
      [...right, { id: iaId('r'), text: '' }],
    )
  }

  const removePair = (index: number) => {
    save(
      left.filter((_, position) => position !== index),
      right.filter((_, position) => position !== index),
    )
  }

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
          Matching pairs
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Left and right columns print side by side with an answer space.
        </Typography>
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1 }}>
        <TextField
          size="small"
          label="Left heading"
          value={String(attrs.left_heading ?? 'Column A')}
          disabled={!editable}
          onChange={(event) => save(left, right, { left_heading: event.target.value })}
          sx={{ flex: 1 }}
        />
        <TextField
          size="small"
          label="Right heading"
          value={String(attrs.right_heading ?? 'Column B')}
          disabled={!editable}
          onChange={(event) => save(left, right, { right_heading: event.target.value })}
          sx={{ flex: 1 }}
        />
      </Stack>
      <Stack spacing={0.75}>
        {Array.from({ length: rows }, (_, index) => (
          <Stack key={index} direction="row" spacing={0.75} alignItems="center">
            <Typography sx={{ width: 20, color: 'text.secondary', fontSize: '0.8em' }}>{index + 1}</Typography>
            <TextField
              size="small"
              label={`Left ${index + 1}`}
              value={left[index]?.text ?? ''}
              disabled={!editable}
              onChange={(event) => setSide('left', index, event.target.value)}
              sx={{ flex: 1 }}
            />
            <TextField
              size="small"
              label={`Right ${String.fromCharCode(97 + index)}`}
              value={right[index]?.text ?? ''}
              disabled={!editable}
              onChange={(event) => setSide('right', index, event.target.value)}
              sx={{ flex: 1 }}
            />
            {editable ? (
              <Tooltip title="Remove pair">
                <IconButton size="small" aria-label={`Remove pair ${index + 1}`} onClick={() => removePair(index)}>
                  <Trash2 size={15} />
                </IconButton>
              </Tooltip>
            ) : null}
          </Stack>
        ))}
      </Stack>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
        {editable ? (
          <Button size="small" startIcon={<Plus size={15} />} sx={{ textTransform: 'none' }} onClick={addPair}>
            Add pair
          </Button>
        ) : null}
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={attrs.show_letters !== false}
              disabled={!editable}
              onChange={(event) => save(left, right, { show_letters: event.target.checked })}
            />
          }
          label={<Typography variant="caption">Show letters</Typography>}
        />
      </Stack>
    </Box>
  )
}