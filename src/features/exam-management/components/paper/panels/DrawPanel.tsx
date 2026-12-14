/** Draw / colour panel backed by an `iaDrawFrame` node. */
import { Box, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { nodeAttrs } from '../../../design/contentNodes'
import type { PaperQuestionDraft } from '../../../design/paperContent'
import { patchNodeAttrs } from './panelUtils'

interface DrawPanelProps {
  question: PaperQuestionDraft
  editable: boolean
  onUpdate: (patch: Partial<PaperQuestionDraft>) => void
}

const HEIGHTS = [25, 35, 45, 60, 80, 100, 140]

export default function DrawPanel({ question, editable, onUpdate }: DrawPanelProps) {
  const attrs = nodeAttrs(question.content, 'iaDrawFrame')
  const save = (extra: Record<string, unknown>) =>
    onUpdate(patchNodeAttrs(question, 'iaDrawFrame', { ...attrs, ...extra }))

  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
          Drawing frame
        </Typography>
        <Typography variant="caption" color="text.secondary">
          A framed area to colour, draw or plot in.
        </Typography>
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <TextField
          size="small"
          type="number"
          label="Height (mm)"
          value={Number(attrs.height_mm) || 45}
          disabled={!editable}
          inputProps={{ min: 15, max: 250 }}
          onChange={(event) => save({ height_mm: Math.max(15, Math.min(250, Number(event.target.value) || 45)) })}
          sx={{ width: { xs: '100%', sm: 130 } }}
        />
        <TextField
          select
          size="small"
          label="Preset height"
          value=""
          disabled={!editable}
          onChange={(event) => save({ height_mm: Number(event.target.value) })}
          sx={{ width: { xs: '100%', sm: 140 } }}
        >
          {HEIGHTS.map((height) => (
            <MenuItem key={height} value={height}>
              {height} mm
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Background"
          value={String(attrs.background ?? 'blank')}
          disabled={!editable}
          onChange={(event) => save({ background: event.target.value })}
          sx={{ width: { xs: '100%', sm: 140 } }}
        >
          <MenuItem value="blank">Blank</MenuItem>
          <MenuItem value="grid">Grid</MenuItem>
          <MenuItem value="dots">Dots</MenuItem>
        </TextField>
        <TextField
          size="small"
          label="Label (optional)"
          value={String(attrs.label ?? '')}
          disabled={!editable}
          onChange={(event) => save({ label: event.target.value })}
          sx={{ flex: 1 }}
        />
      </Stack>
    </Box>
  )
}