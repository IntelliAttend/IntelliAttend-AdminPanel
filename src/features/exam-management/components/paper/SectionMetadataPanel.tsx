/**
 * Section attempt policy and marks formula.
 *
 * Stored in `exam_paper_sections.metadata_json`; the backend recomputes the
 * authoritative award from these rules, so the panel is a thin editor over a
 * small, additive document.
 */
import {
  Box,
  Chip,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material'
import type { PaperSectionDraft, SectionMetadata } from '../../design/paperContent'
import { sectionMarks } from '../../design/paperContent'

interface SectionMetadataPanelProps {
  section: PaperSectionDraft
  editable: boolean
  onChange: (metadata: SectionMetadata) => void
}

export default function SectionMetadataPanel({
  section,
  editable,
  onChange,
}: SectionMetadataPanelProps) {
  const metadata = section.metadata ?? {}
  const attempt = metadata.attempt ?? {}
  const marks = metadata.marks ?? {}

  const patch = (next: SectionMetadata) => onChange({ ...metadata, ...next })

  return (
    <Box
      sx={{
        p: 1.25,
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        mb: 1.5,
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
        <Typography
          sx={{
            fontSize: '0.68rem',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'text.secondary',
          }}
        >
          Section rules
        </Typography>
        <Chip size="small" variant="outlined" label={`${sectionMarks(section)} marks awarded`} />
      </Stack>

      <FormControlLabel
        control={
          <Switch
            size="small"
            checked={Boolean(attempt.enabled)}
            disabled={!editable}
            onChange={(event) =>
              patch({ attempt: { ...attempt, enabled: event.target.checked } })
            }
          />
        }
        label={<Typography variant="caption">Attempt policy (answer any N of M)</Typography>}
      />
      {attempt.enabled ? (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 0.5, mb: 1 }} flexWrap="wrap" useFlexGap>
          <TextField
            size="small"
            type="number"
            label="Answer count"
            value={attempt.answer_count ?? ''}
            disabled={!editable}
            inputProps={{ min: 1, max: 500 }}
            onChange={(event) =>
              patch({
                attempt: {
                  ...attempt,
                  answer_count: Math.max(1, Math.min(500, Number(event.target.value) || 1)),
                },
              })
            }
            sx={{ width: { xs: '100%', sm: 130 } }}
          />
          <TextField
            size="small"
            type="number"
            label="Printed count"
            value={attempt.total_count ?? ''}
            disabled={!editable}
            inputProps={{ min: 1, max: 500 }}
            onChange={(event) =>
              patch({
                attempt: {
                  ...attempt,
                  total_count: Math.max(1, Math.min(500, Number(event.target.value) || 1)),
                },
              })
            }
            sx={{ width: { xs: '100%', sm: 130 } }}
          />
          <TextField
            size="small"
            type="number"
            label="Awarded total (optional)"
            value={attempt.marks_awarded ?? ''}
            disabled={!editable}
            inputProps={{ min: 0, max: 10000 }}
            onChange={(event) =>
              patch({
                attempt: {
                  ...attempt,
                  marks_awarded:
                    event.target.value === ''
                      ? undefined
                      : Math.max(0, Math.min(10000, Number(event.target.value) || 0)),
                },
              })
            }
            sx={{ width: { xs: '100%', sm: 180 } }}
          />
          <TextField
            size="small"
            label="Attempt label (optional)"
            placeholder="Answer any FIVE of the following"
            value={attempt.label ?? ''}
            disabled={!editable}
            onChange={(event) => patch({ attempt: { ...attempt, label: event.target.value } })}
            sx={{ flex: 1, minWidth: { sm: 220 } }}
          />
        </Stack>
      ) : null}

      <FormControlLabel
        control={
          <Switch
            size="small"
            checked={marks.display !== false}
            disabled={!editable}
            onChange={(event) => patch({ marks: { ...marks, display: event.target.checked } })}
          />
        }
        label={<Typography variant="caption">Show section marks</Typography>}
      />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 0.5 }} flexWrap="wrap" useFlexGap>
        <TextField
          size="small"
          type="number"
          label="Total"
          value={marks.total ?? ''}
          disabled={!editable || marks.display === false}
          inputProps={{ min: 0, max: 10000 }}
          onChange={(event) =>
            patch({
              marks: {
                ...marks,
                total:
                  event.target.value === ''
                    ? undefined
                    : Math.max(0, Math.min(10000, Number(event.target.value) || 0)),
              },
            })
          }
          sx={{ width: { xs: '100%', sm: 110 } }}
        />
        <TextField
          size="small"
          label="Formula"
          placeholder="5 × 4 = 20"
          value={marks.formula ?? ''}
          disabled={!editable || marks.display === false}
          inputProps={{ maxLength: 40 }}
          onChange={(event) => patch({ marks: { ...marks, formula: event.target.value } })}
          sx={{ width: { xs: '100%', sm: 180 } }}
        />
        <TextField
          size="small"
          label="Marks label"
          placeholder="Marks"
          value={marks.label ?? ''}
          disabled={!editable || marks.display === false}
          inputProps={{ maxLength: 120 }}
          onChange={(event) => patch({ marks: { ...marks, label: event.target.value } })}
          sx={{ width: { xs: '100%', sm: 160 } }}
        />
        <TextField
          select
          size="small"
          label="Alignment"
          value={marks.alignment ?? 'right'}
          disabled={!editable || marks.display === false}
          onChange={(event) =>
            patch({ marks: { ...marks, alignment: event.target.value as 'left' | 'center' | 'right' } })
          }
          sx={{ width: { xs: '100%', sm: 130 } }}
        >
          <MenuItem value="left">Left</MenuItem>
          <MenuItem value="center">Centre</MenuItem>
          <MenuItem value="right">Right</MenuItem>
        </TextField>
      </Stack>
    </Box>
  )
}