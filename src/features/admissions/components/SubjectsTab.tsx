import { Box, Card, CircularProgress, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useEffect, useState } from 'react'
import apiClient from '@config/apiClient'

interface Subject { code: string; name: string; type?: string | null; credits?: number | null }

export default function SubjectsTab({
  admissionId,
  items,
}: {
  admissionId?: string
  /** Subjects embedded in the admission detail response. */
  items?: Subject[] | null
}) {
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
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Subjects</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Subjects are auto-derived from the selected programme/section curriculum. No manual entry.
      </Typography>
      <Card>
        {loading ? (
          <Box sx={{ p: 3, display: 'flex', justifyContent: 'center' }}><CircularProgress size={24} /></Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Code</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Credits</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {subjectList.length === 0 ? (
                <TableRow><TableCell colSpan={4} align="center"><Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>No subjects resolved yet for this admission's programme/section.</Typography></TableCell></TableRow>
              ) : subjectList.map((s) => (
                <TableRow key={s.code}>
                  <TableCell>{s.code}</TableCell>
                  <TableCell>{s.name}</TableCell>
                  <TableCell>{s.type ?? '-'}</TableCell>
                  <TableCell>{s.credits ?? '-'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </Box>
  )
}
