import { useMemo, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { CheckCircle2, Eye, FileSpreadsheet, Printer, RotateCcw, Send, XCircle } from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { openBlob, saveBlob, storesApi } from '../api'
import {
  useApproveDocument,
  useCancelDocument,
  useConfirmInward,
  useStoreConfig,
  useStoreDocuments,
  useStoresCapabilities,
  useSubmitDocument,
} from '../hooks/useStores'
import { PageHeader, SectionCard, StatusChip } from './StoresUi'
import { errorMessage, money, shortDate } from '../utils/format'
import type { StoreDocument, StoreDocumentFilters } from '../types'

export default function DocumentView({
  title,
  subtitle,
  documentType,
  entryPath,
  confirmInward = false,
}: {
  title: string
  subtitle?: string
  documentType: string
  entryPath?: string
  confirmInward?: boolean
}) {
  const navigate = useNavigate()
  const caps = useStoresCapabilities()
  const config = useStoreConfig()
  const [draft, setDraft] = useState({ date_from: '', date_to: '', branch: '', item_id: '', status_filter: '' })
  const [applied, setApplied] = useState({ ...draft })
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(25)
  const [detail, setDetail] = useState<StoreDocument | null>(null)
  const [cancelTarget, setCancelTarget] = useState<StoreDocument | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [qcTarget, setQcTarget] = useState<StoreDocument | null>(null)
  const [qcRows, setQcRows] = useState<Array<{ line_id: string; item_name: string; quantity: number; accepted: string; rejected: string; damaged: string }>>([])
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const submit = useSubmitDocument()
  const approve = useApproveDocument()
  const confirm = useConfirmInward()
  const cancel = useCancelDocument()

  const filters = useMemo<StoreDocumentFilters>(
    () => ({
      document_type: documentType,
      date_from: applied.date_from || undefined,
      date_to: applied.date_to || undefined,
      branch: applied.branch || undefined,
      item_id: applied.item_id || undefined,
      status_filter: applied.status_filter || undefined,
      search: search || undefined,
      sort_by: 'document_date',
      sort_dir: 'desc',
      page: page + 1,
      page_size: pageSize,
    }),
    [documentType, applied, search, page, pageSize],
  )
  const list = useStoreDocuments(filters)
  const rows = list.data?.items ?? []

  const onExport = async (format: 'excel' | 'pdf') => {
    try {
      if (format === 'excel') {
        saveBlob(await storesApi.exportDocuments('excel', filters), `${documentType}_register.xlsx`)
        setSnack({ severity: 'success', message: 'Register exported to Excel.' })
      } else {
        openBlob(await storesApi.printDocuments(filters))
      }
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const openQc = (row: StoreDocument) => {
    setQcTarget(row)
    setQcRows(row.items.map((line) => ({
      line_id: line.id,
      item_name: line.item_name,
      quantity: line.quantity,
      accepted: String(line.quantity),
      rejected: '0',
      damaged: '0',
    })))
  }

  const onConfirmQc = async () => {
    if (!qcTarget) return
    try {
      await confirm.mutateAsync({
        id: qcTarget.id,
        body: {
          items: qcRows.map((row) => ({
            line_id: row.line_id,
            accepted_qty: Number(row.accepted || 0),
            rejected_qty: Number(row.rejected || 0),
            damaged_qty: Number(row.damaged || 0),
          })),
        },
      })
      setQcTarget(null)
      setSnack({ severity: 'success', message: `${qcTarget.document_no} received into stock.` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const onApprove = async (row: StoreDocument) => {
    try {
      await approve.mutateAsync(row.id)
      setSnack({ severity: 'success', message: `${row.document_no} approved and posted.` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const onSubmitDraft = async (row: StoreDocument) => {
    try {
      await submit.mutateAsync(row.id)
      setSnack({ severity: 'success', message: `${row.document_no} submitted.` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const onPrintInvoice = async (row: StoreDocument) => {
    try {
      openBlob(await storesApi.documentPrint(row.id))
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const onCancel = async () => {
    if (!cancelTarget) return
    try {
      await cancel.mutateAsync({ id: cancelTarget.id, reason: cancelReason || undefined })
      setSnack({ severity: 'success', message: `${cancelTarget.document_no} cancelled and stock reversed.` })
      setCancelTarget(null)
      setCancelReason('')
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  return (
    <Box>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={(
          <Stack direction="row" spacing={1}>
            {entryPath && (
              <Button size="small" variant="contained" onClick={() => navigate(entryPath)}>New Entry</Button>
            )}
            <Button size="small" variant="outlined" startIcon={<Printer size={15} />} onClick={() => void onExport('pdf')}>Print</Button>
            <Button size="small" variant="outlined" color="success" startIcon={<FileSpreadsheet size={15} />} disabled={!caps.canExportReports} onClick={() => void onExport('excel')}>Excel</Button>
          </Stack>
        )}
      />

      <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.25} alignItems={{ lg: 'center' }} useFlexGap flexWrap="wrap">
          <IntelliDateField label="From Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={draft.date_from} onChange={(event) => setDraft({ ...draft, date_from: event.target.value })} sx={{ width: 165 }} />
          <IntelliDateField label="To Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={draft.date_to} onChange={(event) => setDraft({ ...draft, date_to: event.target.value })} sx={{ width: 165 }} />
          <TextField select label="Branch" size="small" value={draft.branch} onChange={(event) => setDraft({ ...draft, branch: event.target.value })} sx={{ width: 180 }}>
            <MenuItem value="">All Branches</MenuItem>
            {(config.data?.branches ?? []).map((branch) => (
              <MenuItem key={branch.value} value={branch.value}>{branch.label}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Item" size="small" value={draft.item_id} onChange={(event) => setDraft({ ...draft, item_id: event.target.value })} sx={{ width: 200 }}>
            <MenuItem value="">All Items</MenuItem>
            {(config.data?.items ?? []).map((item) => (
              <MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Status" size="small" value={draft.status_filter} onChange={(event) => setDraft({ ...draft, status_filter: event.target.value })} sx={{ width: 150 }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="DRAFT">Draft</MenuItem>
            <MenuItem value="PENDING">Pending Approval</MenuItem>
            <MenuItem value="POSTED">Posted</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
          </TextField>
          <TextField size="small" placeholder="Search document / party…" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { setSearch(searchInput); setPage(0) } }} sx={{ width: 220 }} />
          <Button variant="contained" onClick={() => { setApplied({ ...draft }); setSearch(searchInput); setPage(0) }} sx={{ minWidth: 90 }}>Show</Button>
          <Button variant="text" startIcon={<RotateCcw size={15} />} onClick={() => { setDraft({ date_from: '', date_to: '', branch: '', item_id: '', status_filter: '' }); setApplied({ date_from: '', date_to: '', branch: '', item_id: '', status_filter: '' }); setSearchInput(''); setSearch(''); setPage(0) }}>Reset</Button>
        </Stack>
      </Paper>

      <SectionCard>
        {list.isError && <Alert severity="error" sx={{ mb: 1.5 }}>{errorMessage(list.error)}</Alert>}
        <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {['Document No', 'Date', 'Party', 'Location', 'Quantity', 'Amount', 'Status', 'Actions'].map((header) => (
                <TableCell key={header} align={['Quantity', 'Amount'].includes(header) ? 'right' : 'left'} sx={{ fontWeight: 700, backgroundColor: '#e8eef8' }}>
                  {header}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {list.isLoading && rows.length === 0 && (
              <TableRow><TableCell colSpan={8}><Typography variant="body2" color="text.secondary">Loading…</Typography></TableCell></TableRow>
            )}
            {!list.isLoading && rows.length === 0 && (
              <TableRow><TableCell colSpan={8}><Alert severity="info">No documents match the selected filters.</Alert></TableCell></TableRow>
            )}
            {rows.map((row) => (
              <TableRow key={row.id} hover>
                <TableCell><strong>{row.document_no}</strong></TableCell>
                <TableCell>{shortDate(row.document_date)}</TableCell>
                <TableCell>{row.party_name || 'N/A'}</TableCell>
                <TableCell>{row.location_name || 'N/A'}</TableCell>
                <TableCell align="right">{row.total_quantity.toFixed(2)}</TableCell>
                <TableCell align="right">{money(row.total_amount)}</TableCell>
                <TableCell><StatusChip status={row.status} /></TableCell>
                <TableCell>
                  <Stack direction="row" spacing={0.25}>
                    <Tooltip title="View details"><IconButton aria-label="View details" size="small" onClick={() => setDetail(row)}><Eye size={14} /></IconButton></Tooltip>
                    <Tooltip title="Print invoice"><IconButton aria-label="Print invoice" size="small" onClick={() => void onPrintInvoice(row)}><Printer size={14} /></IconButton></Tooltip>
                    {row.status === 'DRAFT' && (
                      <Tooltip title="Submit draft"><IconButton aria-label="Submit draft" size="small" color="primary" onClick={() => void onSubmitDraft(row)}><Send size={14} /></IconButton></Tooltip>
                    )}
                    {row.status === 'PENDING' && !confirmInward && caps.canApprovePurchase && (
                      <Tooltip title="Approve and post"><IconButton aria-label="Approve and post" size="small" color="success" onClick={() => void onApprove(row)}><CheckCircle2 size={14} /></IconButton></Tooltip>
                    )}
                    {confirmInward && row.status === 'PENDING' && caps.canManageInward && (
                      <Tooltip title="Receive (GRN)"><IconButton aria-label="Receive (GRN)" size="small" color="success" onClick={() => openQc(row)}><CheckCircle2 size={14} /></IconButton></Tooltip>
                    )}
                    {row.status !== 'CANCELLED' && caps.canApprovePurchase && (
                      <Tooltip title="Cancel document"><IconButton aria-label="Cancel document" size="small" color="error" onClick={() => setCancelTarget(row)}><XCircle size={14} /></IconButton></Tooltip>
                    )}
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </Box>
        <TablePagination
          component="div"
          count={list.data?.total ?? 0}
          page={page}
          onPageChange={(_, next) => setPage(next)}
          rowsPerPage={pageSize}
          onRowsPerPageChange={(event) => { setPageSize(Number(event.target.value)); setPage(0) }}
          rowsPerPageOptions={[10, 25, 50, 100]}
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} of ${count} · ${money(list.data?.total_amount ?? 0)}`}
        />
      </SectionCard>

      <Dialog aria-labelledby="dialog-title-1" open={Boolean(detail)} onClose={() => setDetail(null)} maxWidth="md" fullWidth>
        <DialogTitle id="dialog-title-1">{detail?.document_label} {detail?.document_no}</DialogTitle>
        <DialogContent>
          {detail && (
            <>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' }, gap: 1, mb: 2 }}>
                {[
                  ['Date', shortDate(detail.document_date)],
                  ['Status', detail.status],
                  ['Party', detail.party_name || 'N/A'],
                  ['Admission No', detail.admission_no || 'N/A'],
                  ['Location', detail.location_name || 'N/A'],
                  ['Payment', `${detail.payment_mode} · ${detail.payment_status}`],
                  ['Invoice', detail.invoice_no || detail.reference_no || 'N/A'],
                  ['Voucher', detail.voucher_id ? 'Posted to ledger' : 'N/A'],
                ].map(([label, value]) => (
                  <Box key={label} sx={{ border: '1px solid #e2e8f0', p: 1 }}>
                    <Typography variant="caption" color="text.secondary">{label}</Typography>
                    <Typography variant="body2" fontWeight={600}>{value}</Typography>
                  </Box>
                ))}
              </Box>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Item</TableCell><TableCell>Batch</TableCell>
                    <TableCell align="right">Qty</TableCell><TableCell align="right">Rate</TableCell>
                    <TableCell align="right">Discount</TableCell><TableCell align="right">Tax</TableCell>
                    <TableCell align="right">Amount</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {detail.items.map((line) => (
                    <TableRow key={line.id}>
                      <TableCell>{line.item_code} — {line.item_name}</TableCell>
                      <TableCell>{line.batch_no}</TableCell>
                      <TableCell align="right">{line.quantity}</TableCell>
                      <TableCell align="right">{money(line.rate)}</TableCell>
                      <TableCell align="right">{money(line.discount)}</TableCell>
                      <TableCell align="right">{money(line.tax)}</TableCell>
                      <TableCell align="right">{money(line.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {detail.narration && <Typography variant="body2" sx={{ mt: 1.5 }}>{detail.narration}</Typography>}
              {detail.return_reason && <Typography variant="body2" sx={{ mt: 0.5 }}>Return reason: {detail.return_reason}</Typography>}
            </>
          )}
        </DialogContent>
        <DialogActions>
          {detail && <Button startIcon={<Printer size={15} />} onClick={() => void onPrintInvoice(detail)}>Print Invoice</Button>}
          <Button onClick={() => setDetail(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={Boolean(qcTarget)} onClose={() => setQcTarget(null)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-2">Receive {qcTarget?.document_no} (GRN)</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Stock increases by the accepted quantity only.
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Item</TableCell><TableCell align="right">Expected</TableCell>
                <TableCell align="right">Accepted</TableCell><TableCell align="right">Rejected</TableCell><TableCell align="right">Damaged</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {qcRows.map((row, index) => (
                <TableRow key={row.line_id}>
                  <TableCell>{row.item_name}</TableCell>
                  <TableCell align="right">{row.quantity}</TableCell>
                  <TableCell align="right">
                    <TextField size="small" type="number" value={row.accepted} inputProps={{ min: 0 }} onChange={(event) => setQcRows((current) => current.map((entry, i) => i === index ? { ...entry, accepted: event.target.value } : entry))} />
                  </TableCell>
                  <TableCell align="right">
                    <TextField size="small" type="number" value={row.rejected} inputProps={{ min: 0 }} onChange={(event) => setQcRows((current) => current.map((entry, i) => i === index ? { ...entry, rejected: event.target.value } : entry))} />
                  </TableCell>
                  <TableCell align="right">
                    <TextField size="small" type="number" value={row.damaged} inputProps={{ min: 0 }} onChange={(event) => setQcRows((current) => current.map((entry, i) => i === index ? { ...entry, damaged: event.target.value } : entry))} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQcTarget(null)}>Cancel</Button>
          <Button variant="contained" color="success" disabled={confirm.isPending} onClick={() => void onConfirmQc()}>Receive Stock</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-3" open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-3">Cancel {cancelTarget?.document_no}?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            The stock movement and any posted ledger voucher will be reversed. The document is kept in history.
          </Typography>
          <TextField label="Reason" fullWidth size="small" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelTarget(null)}>Keep</Button>
          <Button color="error" variant="contained" disabled={cancel.isPending} onClick={() => void onCancel()}>Cancel Document</Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
