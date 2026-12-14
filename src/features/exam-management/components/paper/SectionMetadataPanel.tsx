/**
 * Section marks rules.
 *
 * Stored in `exam_paper_sections.metadata_json`; the backend recomputes the
 * authoritative award from these rules, so the panel is a thin editor over a
 * small, additive document. The section total is derived from "marks per
 * question × number of questions" — the printed equation and total are written
 * back so every surface (preview, editor, PDF) shows the same value.
 */
import { useState } from 'react'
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
import {
  normaliseMarksCount,
  parseSectionMarksFormula,
  sectionMarks,
  sectionMarksEquation,
  sectionMarksProduct,
} from '../../design/paperContent'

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
  const marks = metadata.marks ?? {}
  const legacy = parseSectionMarksFormula(marks.formula)

  // Seed from the stored factors, falling back to a legacy "5 × 4 = 20"
  // equation so an older draft opens pre-filled. State is local so a field can
  // be cleared mid-edit without the previous value immediately reappearing.
  const [perQuestion, setPerQuestion] = useState<string>(
    marks.per_question !== undefined
      ? String(marks.per_question)
      : legacy.perQuestion !== undefined
        ? String(legacy.perQuestion)
        : '',
  )
  const [questionCount, setQuestionCount] = useState<string>(
    marks.question_count !== undefined
      ? String(marks.question_count)
      : legacy.questionCount !== undefined
        ? String(legacy.questionCount)
        : '',
  )

  const patch = (next: SectionMetadata) => onChange({ ...metadata, ...next })

  const per = normaliseMarksCount(perQuestion)
  const count = normaliseMarksCount(questionCount)
  const computedTotal = sectionMarksProduct(per, count)
  const equation = sectionMarksEquation(per, count)
  const displayTotal =
    computedTotal !== undefined
      ? String(computedTotal)
      : marks.total !== undefined
        ? String(marks.total)
        : ''

  const commit = (nextPer: string, nextCount: string) => {
    const perValue = normaliseMarksCount(nextPer)
    const countValue = normaliseMarksCount(nextCount)
    const total = sectionMarksProduct(perValue, countValue)
    patch({
      marks: {
        ...marks,
        per_question: perValue,
        question_count: countValue,
        total,
        formula: sectionMarksEquation(perValue, countValue),
      },
    })
  }

  const onPerQuestionChange = (value: string) => {
    setPerQuestion(value)
    commit(value, questionCount)
  }
  const onQuestionCountChange = (value: string) => {
    setQuestionCount(value)
    commit(perQuestion, value)
  }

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
          label="Marks per question"
          value={perQuestion}
          disabled={!editable || marks.display === false}
          inputProps={{ min: 0, max: 10000, step: 1 }}
          onChange={(event) => onPerQuestionChange(event.target.value)}
          sx={{ width: { xs: '100%', sm: 160 } }}
        />
        <TextField
          size="small"
          type="number"
          label="Number of questions"
          value={questionCount}
          disabled={!editable || marks.display === false}
          inputProps={{ min: 0, max: 10000, step: 1 }}
          onChange={(event) => onQuestionCountChange(event.target.value)}
          sx={{ width: { xs: '100%', sm: 160 } }}
        />
        <TextField
          size="small"
          label="Total"
          value={displayTotal}
          disabled={!editable || marks.display === false}
          inputProps={{ readOnly: true }}
          helperText={equation || marks.formula || ' '}
          FormHelperTextProps={{ sx: { mx: 0.5, whiteSpace: 'nowrap' } }}
          sx={{ width: { xs: '100%', sm: 150 } }}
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
