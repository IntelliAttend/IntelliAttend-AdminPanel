import { Box, Typography, Card, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, IconButton, Tooltip, Snackbar, Alert, LinearProgress, alpha, useTheme } from '@mui/material'
import { FileText, Download } from 'lucide-react'
import { useState } from 'react'
import { useStudentResources, useStudentPresignedUrl } from '../hooks/useStudent'

const formatSize = (b: number) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`

const StudentResources = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: resources, isLoading } = useStudentResources()
  const presignedMutation = useStudentPresignedUrl()
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const handleDownload = async (resourceId: string) => {
    const r = await presignedMutation.mutateAsync(resourceId)
    if (r.success && r.url) {
      window.open(r.url, '_blank')
      setSnack({ msg: 'Opening file...', severity: 'success' })
    } else {
      setSnack({ msg: r.error || 'Failed to get URL', severity: 'error' })
    }
  }

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Learning Resources</Typography>
        <Typography variant="body1" color="text.secondary">Materials shared by your faculty.</Typography>
      </Box>

      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>File</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Size</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Shared By</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && <TableRow><TableCell colSpan={6}><LinearProgress /></TableCell></TableRow>}
              {!isLoading && (!resources || resources.length === 0) && (
                <TableRow><TableCell colSpan={6} align="center"><Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>No resources available</Typography></TableCell></TableRow>
              )}
              {resources?.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <FileText size={16} />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.file_name}</Typography>
                    </Stack>
                  </TableCell>
                  <TableCell><Typography variant="caption">{r.mime_type}</Typography></TableCell>
                  <TableCell><Typography variant="caption">{formatSize(r.file_size)}</Typography></TableCell>
                  <TableCell><Chip label={r.faculty_id} size="small" variant="outlined" /></TableCell>
                  <TableCell><Typography variant="caption">{r.created_at ? new Date(r.created_at).toLocaleDateString() : '-'}</Typography></TableCell>
                  <TableCell align="right">
                    <Tooltip title="Download">
                      <IconButton size="small" color="primary" onClick={() => handleDownload(r.id)}>
                        <Download size={16} />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Snackbar open={Boolean(snack)} autoHideDuration={4000} onClose={() => setSnack(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={snack?.severity || 'info'} variant="filled" sx={{ borderRadius: 2 }}>{snack?.msg}</Alert>
      </Snackbar>
    </Box>
  )
}

export default StudentResources
