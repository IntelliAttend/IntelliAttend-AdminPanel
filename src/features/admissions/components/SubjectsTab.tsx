import { Box, Skeleton, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, alpha, useTheme } from '@mui/material'
import { BookOpen, GraduationCap } from 'lucide-react'
import { useEffect, useState } from 'react'
import apiClient from '@config/apiClient'
import { AdmissionEmptyState, AdmissionSectionCard, AdmissionTab } from './AdmissionSectionCard'

interface Subject { code: string; name: string; type?: string | null; credits?: number | null }

export default function SubjectsTab({
  admissionId,
  items,
}: {
  admissionId?: string
  /** Subjects embedded in the admission detail response. */
  items?: Subject[] | null
}) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const hasItems = Array.isArray(items)
  const [fetched, setFetched] = useState<Subject[]>([])
  const [loading, setLoading] = useState(!hasItems && Boolean(admissionId))

  useEffect(() => {
    if (hasItems || !admissionId) return
    let cancelled = false
    apiClient.get(`/api/v1/admissions/${admissionId}/subjects`)
      .then(({ data }) => { if (!cancelled) setFetched((data?.items ?? []) as Subject[]) })
      .catch(() => { if (!cancelled) setFetched([]) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [admissionId, hasItems])

  const subjectList = hasItems ? items! : fetched

  return (
    <AdmissionTab
      title="Subjects"
      subtitle="Subjects are auto-derived from the selected programme/section curriculum."
    >
      <AdmissionSectionCard
        icon={BookOpen}
        title="Course subjects"
        subtitle="Mapped automatically from the programme and section."
        tint="#8b5cf6"
      >
        {loading ? (
          <Stack spacing={1}>
            {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={40} sx={{ borderRadius: 2 }} />)}
          </Stack>
        ) : subjectList.length === 0 ? (
          <AdmissionEmptyState
            icon={GraduationCap}
            title="No subjects resolved yet"
            hint="Subjects appear once the programme/section curriculum is configured."
          />
        ) : (
          <TableContainer sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: isDark ? alpha('#fff', 0.025) : '#f8fafc' }}>
                  {['Code', 'Subject', 'Type', 'Credits'].map((head) => (
                    <TableCell
                      key={head}
                      align={head === 'Credits' ? 'right' : 'left'}
                      sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.25 }}
                    >
                      {head}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {subjectList.map((s) => (
                  <TableRow key={s.code} hover>
                    <TableCell>
                      <Box sx={{
                        display: 'inline-flex', alignItems: 'center', fontFamily: 'monospace', fontWeight: 700,
                        fontSize: '0.72rem', px: 1, py: 0.35, borderRadius: 1.25,
                        bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9', border: '1px solid', borderColor: 'divider',
                      }}>
                        {s.code}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{s.name}</TableCell>
                    <TableCell>{s.type ?? '—'}</TableCell>
                    <TableCell align="right">{s.credits ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          Subjects are auto-derived from the selected programme/section curriculum. No manual entry.
        </Typography>
      </AdmissionSectionCard>
    </AdmissionTab>
  )
}
