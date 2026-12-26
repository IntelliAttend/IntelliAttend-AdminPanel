/**
 * Faculty dashboard section for assigned examination papers.
 *
 * Compact summary of the caller's own assignments with a link to the full
 * list. Hidden entirely for users without the contribute permission.
 */
import { Box, Button, Card, Chip, Skeleton, Stack, Typography, alpha, useTheme } from '@mui/material'
import { ArrowRight, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { assignmentStatusLabel, ASSIGNMENT_STATUS_COLOR, isAssignmentUsable } from '@features/exam-management/assignments'
import { useExamPermissions } from '@features/exam-management/hooks/useExamPermissions'
import { useMyAssignments } from '@features/exam-management/hooks/useExamAssignments'

export default function FacultyExamPapersCard() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const permissions = useExamPermissions()
  const assignmentsQuery = useMyAssignments()

  if (permissions.loading || !permissions.canContribute) return null

  const assignments = (assignmentsQuery.data ?? []).filter(
    (item) => isAssignmentUsable(item),
  )
  const visible = assignments.slice(0, 3)

  return (
    <Card
      sx={{
        borderRadius: 3,
        boxShadow: 'none',
        border: '1px solid',
        borderColor: border,
        bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff',
      }}
    >
      <Box
        sx={{
          px: 3,
          py: 1.75,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid',
          borderColor: isDark ? alpha('#fff', 0.07) : '#f1f5f9',
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <FileText size={16} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Examination Papers
          </Typography>
          {assignments.length > 0 && (
            <Chip
              size="small"
              label={assignments.length}
              sx={{ height: 18, fontSize: '0.62rem', fontWeight: 700, border: 'none' }}
            />
          )}
        </Stack>
        <Button
          component={Link}
          to="/dashboard/faculty/exam-papers"
          size="small"
          endIcon={<ArrowRight size={13} />}
          sx={{ textTransform: 'none', fontWeight: 600, color: 'primary.main' }}
        >
          View all
        </Button>
      </Box>

      <Box sx={{ px: 3, py: 2 }}>
        {assignmentsQuery.isLoading ? (
          <Stack spacing={1}>
            <Skeleton variant="rounded" height={38} />
            <Skeleton variant="rounded" height={38} />
          </Stack>
        ) : visible.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No examination papers are assigned to you right now.
          </Typography>
        ) : (
          <Stack spacing={1}>
            {visible.map((assignment) => (
              <Box
                key={assignment.id}
                component={Link}
                to={`/dashboard/faculty/exam-papers/paper/${assignment.paper_id}`}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.25,
                  textDecoration: 'none',
                  color: 'inherit',
                  p: 1,
                  mx: -1,
                  borderRadius: 2,
                  '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.05) },
                }}
              >
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                    {assignment.paper_title ?? 'Question paper'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {assignment.examination_name ?? 'Examination'}
                    {assignment.subject_name ? ` · ${assignment.subject_name}` : ''}
                  </Typography>
                </Box>
                {assignment.review_status === 'changes_requested' ? (
                  <Chip size="small" variant="outlined" color="warning" label="Corrections" />
                ) : (
                  <Chip
                    size="small"
                    variant="outlined"
                    color={ASSIGNMENT_STATUS_COLOR[assignmentStatusLabel(assignment)]}
                    label={assignmentStatusLabel(assignment)}
                  />
                )}
              </Box>
            ))}
          </Stack>
        )}
      </Box>
    </Card>
  )
}
