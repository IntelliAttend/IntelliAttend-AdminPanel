/**
 * Report catalogue - the spine's report surface.
 *
 * Every report is a definition on the server: the columns, the formulas and
 * the saved views live there. This screen picks one, runs it, and renders
 * what comes back. A saved view lets one person keep their own column
 * selection without changing the report for anyone else.
 */

import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  ListItemText,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Download, FileSpreadsheet, Play, Table2 } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { useAuthStore } from '@store/authStore'
import {
  useReportColumns,
  useReportDefinitions,
  useReportViews,
  useRunReport,
  useSaveReportView,
} from '../hooks/useReports'

/** A cell value, rendered without the word "null" anywhere. */
function formatCell(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  return String(value)
}

export default function ReportCatalog() {
  const [selected, setSelected] = useState<string | null>(null)
  const [viewOpen, setViewOpen] = useState(false)
  const [viewName, setViewName] = useState('')
  const [visible, setVisible] = useState<string[]>([])
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const { data: definitions = [], isLoading } = useReportDefinitions()
  const { data: detail } = useReportColumns(selected ?? undefined)
  const { data: result, isLoading: running } = useRunReport(selected ?? undefined)
  const { data: views = [] } = useReportViews(selected ?? undefined)
  const saveView = useSaveReportView()

  const download = async (fmt: 'csv' | 'xlsx') => {
    if (!selected) return
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL ?? ''}/api/v1/reporting/${selected}/export?fmt=${fmt}`,
        {
          credentials: 'include',
          headers: {
            'X-IA-Session': '1',
            Authorization: `Bearer ${useAuthStore.getState().token ?? ''}`,
          },
        },
      )
      if (!response.ok) throw new Error('export failed')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${selected.replace(/\./g, '_')}.${fmt}`
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      setSnack({ message: 'The export failed.', severity: 'error' })
    }
  }

  const openViews = () => {
    setVisible(detail?.columns.map((c) => c.key) ?? [])
    setViewName('')
    setViewOpen(true)
  }

  const saveCurrentView = async () => {
    if (!selected || !viewName.trim()) return
    try {
      await saveView.mutateAsync({ code: selected, name: viewName.trim(), visibleColumns: visible })
      setViewOpen(false)
      setSnack({ message: 'View saved.', severity: 'success' })
    } catch (e: unknown) {
      const detail =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Could not save the view.'
      setSnack({ message: detail, severity: 'error' })
    }
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
      <Reveal>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>
          Report catalogue
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Every report is a definition. Columns and formulas live on the server.
        </Typography>
      </Reveal>

      <Reveal delay={0.1}>
        <Card>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Report</TableCell>
                  <TableCell>Module</TableCell>
                  <TableCell>Entity</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <Box sx={{ textAlign: 'center', py: 3 }}>
                        <CircularProgress size={22} />
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && definitions.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                        No reports are defined for this tenant yet.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {definitions.map((d) => (
                  <TableRow key={d.code} hover selected={selected === d.code}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {d.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" fontFamily="monospace">
                        {d.code}
                      </Typography>
                    </TableCell>
                    <TableCell>{d.module_code}</TableCell>
                    <TableCell>{d.entity}</TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Button
                          size="small"
                          variant={selected === d.code ? 'contained' : 'outlined'}
                          startIcon={<Play size={14} />}
                          onClick={() => setSelected(d.code)}
                        >
                          Run
                        </Button>
                        {selected === d.code && (
                          <>
                            <Button size="small" variant="text" startIcon={<Download size={14} />} onClick={() => download('csv')}>
                              CSV
                            </Button>
                            <Button size="small" variant="text" startIcon={<FileSpreadsheet size={14} />} onClick={() => download('xlsx')}>
                              Excel
                            </Button>
                          </>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      {selected && (
        <Reveal delay={0.14}>
          <Card sx={{ p: 2, mt: 3 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                {detail?.name ?? selected}
              </Typography>
              <Button size="small" startIcon={<Table2 size={14} />} onClick={openViews}>
                Save a view
              </Button>
            </Stack>

            {views.length > 0 && (
              <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap' }}>
                {views.map((v) => (
                  <Chip key={v.id} size="small" variant="outlined" label={v.name} />
                ))}
              </Stack>
            )}

            {running && <CircularProgress size={20} />}
            {result && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      {result.columns.map((c) => (
                        <TableCell
                          key={c.key}
                          align={c.data_type === 'float' || c.data_type === 'int' ? 'right' : 'left'}
                        >
                          {c.label}
                          {c.formula && (
                            <Typography variant="caption" color="text.secondary" display="block">
                              {c.formula}
                            </Typography>
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {result.rows.map((row, i) => (
                      <TableRow key={i}>
                        {result.columns.map((c) => (
                          <TableCell
                            key={c.key}
                            align={c.data_type === 'float' || c.data_type === 'int' ? 'right' : 'left'}
                          >
                            {formatCell(row[c.key])}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                    {result.rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={result.columns.length}>
                          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                            No rows for this report.
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )}
                    {Object.keys(result.totals ?? {}).length > 0 && (
                      <TableRow>
                        {result.columns.map((c) => (
                          <TableCell
                            key={c.key}
                            align={c.data_type === 'float' || c.data_type === 'int' ? 'right' : 'left'}
                            sx={{ fontWeight: 700 }}
                          >
                            {formatCell(result.totals[c.key])}
                          </TableCell>
                        ))}
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Card>
        </Reveal>
      )}

      <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Save a view</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Your own column selection for this report.
          </Typography>
          <TextField
            label="View name"
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            size="small"
            sx={{ mb: 2 }}
            fullWidth
          />
          <FormControl fullWidth size="small">
            <InputLabel>Columns</InputLabel>
            <Select
              multiple
              label="Columns"
              value={visible}
              onChange={(e) => setVisible(e.target.value as string[])}
            >
              {(detail?.columns ?? []).map((c) => (
                <MenuItem key={c.key} value={c.key}>
                  <Checkbox checked={visible.includes(c.key)} />
                  <ListItemText primary={c.label} secondary={c.formula ?? c.key} />
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveCurrentView} disabled={saveView.isPending}>
            Save view
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={4000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity={snack.severity} onClose={() => setSnack(null)} variant="filled">
            {snack.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  )
}
