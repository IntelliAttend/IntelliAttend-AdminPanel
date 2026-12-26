/**
 * Live marks and validation summary.
 *
 * Internal choices are already reduced to one alternative by
 * `paperMarks`; this panel only presents the result and the validation
 * issues produced by the same pure module.
 */
import { Alert, Box, Chip, LinearProgress, Stack, Typography, alpha } from '@mui/material'
import { AlertTriangle, CheckCircle2, CircleAlert } from 'lucide-react'
import {
  paperMarks,
  sectionMarks,
  validatePaper,
  type PaperIssue,
  type PaperMarks,
  type PaperSectionDraft,
} from '../../design/paperContent'

export default function MarksSummary({
  sections,
  maxMarks,
  marks: preparedMarks,
  issues: preparedIssues,
  onFocusIssue,
}: {
  sections: PaperSectionDraft[]
  maxMarks: number | null | undefined
  /** Precomputed by the editor so this panel never re-walks the whole paper. */
  marks?: PaperMarks
  issues?: PaperIssue[]
  onFocusIssue?: (issue: PaperIssue) => void
}) {
  const marks = preparedMarks ?? paperMarks(sections)
  const issues = preparedIssues ?? validatePaper(sections, maxMarks)
  const errors = issues.filter((issue) => issue.level === 'error')
  const warnings = issues.filter((issue) => issue.level === 'warning')
  const ratio =
    typeof maxMarks === 'number' && maxMarks > 0 ? Math.min(1.2, marks.total / maxMarks) : 0
  const matches = typeof maxMarks === 'number' && maxMarks > 0 && marks.total === maxMarks

  return (
    <Box sx={{ p: 1.5 }}>
      <Stack direction="row" alignItems="baseline" spacing={1}>
        <Typography variant="h5" sx={{ fontWeight: 800 }}>
          {marks.total}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          / {typeof maxMarks === 'number' && maxMarks > 0 ? maxMarks : '—'} marks
        </Typography>
        <Box sx={{ flex: 1 }} />
        {matches && <Chip size="small" color="success" icon={<CheckCircle2 size={14} />} label="Matches" />}
      </Stack>
      <LinearProgress
        variant="determinate"
        value={Math.min(100, ratio * 100)}
        color={marks.total > (maxMarks ?? Infinity) ? 'error' : matches ? 'success' : 'primary'}
        sx={{ height: 6, borderRadius: 3, my: 1 }}
      />
      <Stack direction="row" spacing={1.5} sx={{ mb: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {marks.sectionCount} sections
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {marks.questionCount} questions
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {marks.choiceGroups} choices
        </Typography>
      </Stack>

      <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
        SECTION TOTALS
      </Typography>
      <Stack spacing={0.5} sx={{ mt: 0.5, mb: 1.5 }}>
        {sections.map((section) => (
          <Stack key={section.clientId} direction="row" spacing={1} alignItems="center">
            <Box
              component="button"
              onClick={() => document.getElementById(`section-${section.clientId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              sx={{
                all: 'unset',
                cursor: 'pointer',
                flex: 1,
                minWidth: 0,
                fontSize: '0.82rem',
                color: 'text.secondary',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                '&:hover': { color: 'primary.main' },
              }}
            >
              {section.title || 'Untitled section'}
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              {marks.perSection[section.clientId] ?? sectionMarks(section)}
            </Typography>
          </Stack>
        ))}
      </Stack>

      {errors.length > 0 && (
        <Alert severity="error" icon={<CircleAlert size={18} />} sx={{ mb: 1, py: 0.25 }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {errors.length} blocking issue{errors.length === 1 ? '' : 's'}
          </Typography>
          {errors.slice(0, 4).map((issue) => (
            <Box
              key={issue.id}
              component="button"
              onClick={() => onFocusIssue?.(issue)}
              sx={{ all: 'unset', display: 'block', cursor: 'pointer', fontSize: '0.78rem', opacity: 0.9 }}
            >
              • {issue.message}
            </Box>
          ))}
        </Alert>
      )}
      {warnings.length > 0 && (
        <Alert severity="warning" icon={<AlertTriangle size={18} />} sx={{ py: 0.25, bgcolor: (t) => alpha(t.palette.warning.main, 0.08) }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {warnings.length} warning{warnings.length === 1 ? '' : 's'}
          </Typography>
          {warnings.slice(0, 4).map((issue) => (
            <Box
              key={issue.id}
              component="button"
              onClick={() => onFocusIssue?.(issue)}
              sx={{ all: 'unset', display: 'block', cursor: 'pointer', fontSize: '0.78rem', opacity: 0.9 }}
            >
              • {issue.message}
            </Box>
          ))}
        </Alert>
      )}
      {issues.length === 0 && (
        <Alert severity="success" icon={<CheckCircle2 size={18} />} sx={{ py: 0.25 }}>
          <Typography variant="body2">Paper is valid and the marks match.</Typography>
        </Alert>
      )}
    </Box>
  )
}
