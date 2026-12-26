import { useMemo, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Paper,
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
import { FileSpreadsheet, FileText, Printer, RotateCcw } from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { openBlob, saveBlob, storesApi } from '../api'
import { useStoreConfig, useStoreReport, useStoresCapabilities } from '../hooks/useStores'
import { PageHeader, SectionCard } from './StoresUi'
import { errorMessage, money, monthStartIso, todayIso } from '../utils/format'

interface ReportOption {
  value: string
  label: string
}

const humanize = (key: string) => key.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())

const renderValue = (key: string, value: unknown) => {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'number') {
    return /amount|value|total|cost|balance/i.test(key) ? money(value) : value.toLocaleString('en-IN')
  }
  return String(value)
}

export default function ReportView({
  title,
  subtitle,
  reports,
}: {
  title: string
  subtitle?: string
  reports: ReportOption[]
}) {
  const caps = useStoresCapabilities()
  const config = useStoreConfig()
  const defaults = useMemo(
    () => ({ date_from: monthStartIso(), date_to: todayIso(), branch: '', item_id: '', search: '' }),
    [],
  )
  const [name, setName] = useState(reports[0]?.value ?? '')
  const [draft, setDraft] = useState({ ...defaults })
  const [applied, setApplied] = useState<{ name: string; filters: typeof defaults } | null>(
    reports[0] ? { name: reports[0].value, filters: defaults } : null,
  )
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const report = useStoreReport(applied?.name ?? null, applied?.filters ?? {})

  const onShow = () => {
    if (!name) {
      setSnack({ severity: 'warning', message: 'Choose a report.' })
      return
    }
    if (draft.date_to < draft.date_from) {
      setSnack({ severity: 'warning', message: 'To Date cannot be earlier than From Date.' })
      return
    }
    setApplied({ name, filters: { ...draft } })
  }

  const onExport = async (format: 'excel' | 'pdf', print = false) => {
    if (!applied) {
      setSnack({ severity: 'warning', message: 'Generate the report first.' })
      return
    }
    try {
      const blob = await storesApi.exportReport(applied.name, format, applied.filters)
      if (format === 'excel') {
        saveBlob(blob, `${applied.name}.xlsx`)
        setSnack({ severity: 'success', message: 'Report exported to Excel.' })
      } else if (print) {
        openBlob(blob)
      } else {
        saveBlob(blob, `${applied.name}.pdf`)
      }
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const data = report.data

  return (
    <Box>
      <PageHeader title={title} subtitle={subtitle} />
      <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.25} alignItems={{ lg: 'center' }} useFlexGap flexWrap="wrap">
          <TextField select label="Report" size="small" value={name} onChange={(event) => setName(event.target.value)} sx={{ width: 260 }}>
            {reports.map((option) => (
              <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
            ))}
          </TextField>
          <IntelliDateField label="From Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={draft.date_from} onChange={(event) => setDraft({ ...draft, date_from: event.target.value })} sx={{ width: 165 }} />
          <IntelliDateField label="To Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={draft.date_to} onChange={(event) => setDraft({ ...draft, date_to: event.target.value })} sx={{ width: 165 }} />
          <TextField select label="Branch" size="small" value={draft.branch} onChange={(event) => setDraft({ ...draft, branch: event.target.value })} sx={{ width: 180 }}>
            <MenuItem value="">All Branches</MenuItem>
            {(config.data?.branches ?? []).map((branch) => (
              <MenuItem key={branch.value} value={branch.value}>{branch.label}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Item" size="small" value={draft.item_id} onChange={(event) => setDraft({ ...draft, item_id: event.target.value })} sx={{ width: 190 }}>
            <MenuItem value="">All Items</MenuItem>
            {(config.data?.items ?? []).map((item) => (
              <MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>
            ))}
          </TextField>
          <TextField label="Search" size="small" value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} sx={{ width: 180 }} />
          <Button variant="contained" onClick={onShow} sx={{ minWidth: 90 }}>SHOW</Button>
          <Button variant="outlined" color="success" startIcon={<FileSpreadsheet size={15} />} disabled={!caps.canExportReports} onClick={() => void onExport('excel')}>Excel</Button>
          <Button variant="outlined" startIcon={<FileText size={15} />} disabled={!caps.canExportReports} onClick={() => void onExport('pdf')}>PDF</Button>
          <Button variant="outlined" startIcon={<Printer size={15} />} onClick={() => void onExport('pdf', true)}>Print</Button>
          <Button variant="text" startIcon={<RotateCcw size={15} />} onClick={() => { setDraft({ ...defaults }); setApplied({ name, filters: defaults }) }}>Reset</Button>
        </Stack>
      </Paper>

      <SectionCard>
        {report.isLoading && (
          <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress size={30} /></Box>
        )}
        {report.isError && <Alert severity="error">{errorMessage(report.error)}</Alert>}
        {!report.isLoading && !report.isError && data && (
          <>
            <Box sx={{ mb: 2, borderBottom: '2px solid #1e3a8a', pb: 1 }}>
              <Typography variant="h6" fontWeight={800} sx={{ color: '#1e3a8a' }}>{data.institution_name}</Typography>
              <Typography variant="subtitle1" fontWeight={700}>{data.title}</Typography>
              <Typography variant="caption" color="text.secondary">
                {data.filters.date_from} to {data.filters.date_to} · Branch: {data.filters.branch || 'All'} · Generated {new Date(data.generated_at).toLocaleString()}
              </Typography>
            </Box>
            <TableContainer sx={{ maxHeight: '55vh' }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    {data.columns.map((column) => (
                      <TableCell key={column} sx={{ fontWeight: 700, backgroundColor: '#e8eef8', whiteSpace: 'nowrap' }}>{humanize(column)}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={Math.max(1, data.columns.length)}>
                        <Alert severity="info">No records for this report and filter selection.</Alert>
                      </TableCell>
                    </TableRow>
                  ) : data.rows.map((row, index) => (
                    <TableRow key={index} hover>
                      {data.columns.map((column) => {
                        const value = row[column]
                        return (
                          <TableCell key={column} align={typeof value === 'number' ? 'right' : 'left'}>
                            {renderValue(column, value)}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            {Object.keys(data.summary ?? {}).length > 0 && (
              <Stack direction="row" spacing={3} useFlexGap flexWrap="wrap" sx={{ mt: 2, pt: 1.5, borderTop: '1px solid #e2e8f0' }}>
                {Object.entries(data.summary).map(([key, value]) => (
                  <Typography key={key} variant="body2">
                    <strong>{humanize(key)}:</strong> {typeof value === 'number' ? (/(amount|value|total|collected)/i.test(key) ? money(value) : value.toLocaleString('en-IN')) : String(value)}
                  </Typography>
                ))}
              </Stack>
            )}
          </>
        )}
      </SectionCard>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
