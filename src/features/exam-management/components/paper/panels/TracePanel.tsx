/** Trace-and-write panel backed by an `iaTraceRow` node. */
import {
  Box,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material'
import { nodeAttrs } from '../../../design/contentNodes'
import type { PaperQuestionDraft } from '../../../design/paperContent'
import { patchNodeAttrs } from './panelUtils'

interface TracePanelProps {
  question: PaperQuestionDraft
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

export default function TracePanel({ question, editable, onUpdate }: TracePanelProps) {
  const attrs = nodeAttrs(question.content, 'iaTraceRow')
  const save = (extra: Record<string, unknown>) =>
    onUpdate(patchNodeAttrs(question, 'iaTraceRow', { ...attrs, ...extra }))

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
          Trace row
        </Typography>
        <Typography variant="caption" color="text.secondary">
          The glyphs students trace along the guide line.
        </Typography>
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1 }}>
        <TextField
          size="small"
          label="Text to trace"
          value={String(attrs.text ?? '')}
          disabled={!editable}
          onChange={(event) => save({ text: event.target.value })}
          sx={{ flex: 1 }}
        />
        <TextField
          size="small"
          type="number"
          label="Repeats"
          value={Number(attrs.repeats) || 3}
          disabled={!editable}
          inputProps={{ min: 1, max: 12 }}
          onChange={(event) => save({ repeats: Math.max(1, Math.min(12, Number(event.target.value) || 3)) })}
          sx={{ width: { xs: '100%', sm: 110 } }}
        />
        <TextField
          select
          size="small"
          label="Guide"
          value={String(attrs.guide ?? 'dotted')}
          disabled={!editable}
          onChange={(event) => save({ guide: event.target.value })}
          sx={{ width: { xs: '100%', sm: 120 } }}
        >
          <MenuItem value="dotted">Dotted</MenuItem>
          <MenuItem value="solid">Solid</MenuItem>
        </TextField>
      </Stack>
      <FormControlLabel
        control={
          <Switch
            size="small"
            checked={attrs.baseline !== false}
            disabled={!editable}
            onChange={(event) => save({ baseline: event.target.checked })}
          />
        }
        label={<Typography variant="caption">Baseline</Typography>}
      />
    </Box>
  )
}