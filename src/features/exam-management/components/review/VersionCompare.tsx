/**
 * Side-by-side academic comparison of two paper versions.
 *
 * The diff is computed from read-only version content; nothing is regenerated
 * or written. Rich text (including equations) is rendered from the original
 * documents so comparison preserves formatting.
 */
import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
  alpha,
} from '@mui/material'
import { ArrowLeftRight } from 'lucide-react'
import { usePaperVersion } from '../../hooks/useExamPapers'
import { diffVersions, type QuestionChange } from '../../design/versionDiff'
import DocRenderer from '../paper/DocRenderer'
import type { PaperVersion } from '../../types'

const CHANGE_LABEL: Record<string, string> = {
  text: 'Text',
  marks: 'Marks',
  type: 'Type',
  section: 'Section',
  choice: 'Internal choice',
}

function QuestionDoc({ change }: { change: QuestionChange }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
        gap: 1.5,
        mt: 1,
      }}
    >
      <Box
        sx={{
          p: 1.25,
          borderRadius: 1.5,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: (t) => alpha(t.palette.error.main, 0.04),
        }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
          Before · {change.before.marks} marks · {change.before.type}
        </Typography>
        <DocRenderer doc={change.before.content} />
      </Box>
      <Box
        sx={{
          p: 1.25,
          borderRadius: 1.5,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: (t) => alpha(t.palette.success.main, 0.05),
        }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
          After · {change.after.marks} marks · {change.after.type}
        </Typography>
        <DocRenderer doc={change.after.content} />
      </Box>
    </Box>
  )
}

export default function VersionCompare({
  paperId,
  versions,
  initialA,
  initialB,
}: {
  paperId: string
  versions: PaperVersion[]
  initialA?: string
  initialB?: string
}) {
  const [versionA, setVersionA] = useState(initialA ?? versions[versions.length - 1]?.id ?? '')
  const [versionB, setVersionB] = useState(initialB ?? versions[0]?.id ?? '')

  const aQuery = usePaperVersion(paperId, versionA)
  const bQuery = usePaperVersion(paperId, versionB)

  const diff = useMemo(
    () => (aQuery.data && bQuery.data ? diffVersions(aQuery.data, bQuery.data) : null),
    [aQuery.data, bQuery.data],
  )

  const selector = (
    label: string,
    value: string,
    onChange: (value: string) => void,
  ) => (
    <TextField
      select
      size="small"
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={{ minWidth: 170 }}
    >
      {versions.map((version) => (
        <MenuItem key={version.id} value={version.id}>
          Version {version.version_no} · {version.status}
        </MenuItem>
      ))}
    </TextField>
  )

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
        {selector('Compare from', versionA, setVersionA)}
        <ArrowLeftRight size={16} style={{ opacity: 0.6 }} />
        {selector('Compare to', versionB, setVersionB)}
      </Stack>

      {(aQuery.isLoading || bQuery.isLoading) && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
          <CircularProgress />
        </Box>
      )}
      {(aQuery.isError || bQuery.isError) && (
        <Alert severity="error">Could not load one of the versions.</Alert>
      )}

      {diff && (
        <>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip size="small" variant="outlined" label={`${diff.summary.added} added`} color="success" />
            <Chip size="small" variant="outlined" label={`${diff.summary.removed} removed`} color="error" />
            <Chip size="small" variant="outlined" label={`${diff.summary.modified} modified`} color="warning" />
            <Chip size="small" variant="outlined" label={`${diff.summary.marksChanged} mark changes`} />
            <Chip size="small" variant="outlined" label={`${diff.summary.typeChanged} type changes`} />
            <Chip size="small" variant="outlined" label={`${diff.summary.sectionChanges} section changes`} />
            <Chip size="small" variant="outlined" label={`${diff.summary.sectionInstructionChanges} instruction changes`} />
            <Chip size="small" variant="outlined" label={`${diff.summary.choiceChanged} choice changes`} />
          </Stack>

          {diff.summary.added + diff.summary.removed + diff.summary.modified === 0 &&
            diff.sectionChanges.length === 0 &&
            diff.sectionInstructionChanges.length === 0 && (
              <Alert severity="info">The two versions have identical academic content.</Alert>
            )}

          {diff.sectionChanges.length > 0 && (
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
                Section structure
              </Typography>
              <Stack spacing={0.5}>
                {diff.sectionChanges.map((change) => (
                  <Stack key={`${change.title}-${change.change}`} direction="row" spacing={1}>
                    <Chip
                      size="small"
                      variant="outlined"
                      label={change.change}
                      color={
                        change.change === 'added'
                          ? 'success'
                          : change.change === 'removed'
                            ? 'error'
                            : 'info'
                      }
                    />
                    <Typography variant="body2">{change.title}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>
          )}

          {diff.sectionInstructionChanges.length > 0 && (
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
                Section instructions
              </Typography>
              <Stack spacing={1}>
                {diff.sectionInstructionChanges.map((change) => (
                  <Box
                    key={`${change.title}-instructions`}
                    sx={{
                      p: 1.25,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
                      {change.title}
                    </Typography>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                        gap: 1.5,
                      }}
                    >
                      <Box sx={{ p: 1, borderRadius: 1.25, bgcolor: (t) => alpha(t.palette.error.main, 0.04) }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                          Before
                        </Typography>
                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                          {change.before || '—'}
                        </Typography>
                      </Box>
                      <Box sx={{ p: 1, borderRadius: 1.25, bgcolor: (t) => alpha(t.palette.success.main, 0.05) }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                          After
                        </Typography>
                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                          {change.after || '—'}
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                ))}
              </Stack>
            </Box>
          )}

          {diff.added.length > 0 && (
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
                Added questions
              </Typography>
              <Stack spacing={1}>
                {diff.added.map((question) => (
                  <Box
                    key={question.key}
                    sx={{
                      p: 1.25,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: (t) => alpha(t.palette.success.main, 0.05),
                    }}
                  >
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      Q {question.number} · {question.sectionTitle} · {question.marks} marks
                    </Typography>
                    <DocRenderer doc={question.content} />
                  </Box>
                ))}
              </Stack>
            </Box>
          )}

          {diff.removed.length > 0 && (
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
                Removed questions
              </Typography>
              <Stack spacing={1}>
                {diff.removed.map((question) => (
                  <Box
                    key={question.key}
                    sx={{
                      p: 1.25,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: (t) => alpha(t.palette.error.main, 0.05),
                    }}
                  >
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      Q {question.number} · {question.sectionTitle} · {question.marks} marks
                    </Typography>
                    <DocRenderer doc={question.content} />
                  </Box>
                ))}
              </Stack>
            </Box>
          )}

          {diff.modified.length > 0 && (
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
                Modified questions
              </Typography>
              <Stack spacing={1.5}>
                {diff.modified.map((change) => (
                  <Box
                    key={change.key}
                    sx={{
                      p: 1.25,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        Q {change.after.number} · {change.after.sectionTitle}
                      </Typography>
                      {change.changes.map((field) => (
                        <Chip
                          key={field}
                          size="small"
                          variant="outlined"
                          color={field === 'marks' ? 'warning' : 'info'}
                          label={CHANGE_LABEL[field] ?? field}
                        />
                      ))}
                    </Stack>
                    <QuestionDoc change={change} />
                  </Box>
                ))}
              </Stack>
            </Box>
          )}
        </>
      )}
    </Stack>
  )
}