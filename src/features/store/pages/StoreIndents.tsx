import React, { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import DocumentLineEditor from '../components/DocumentLineEditor'
import { useIndent, useIndents, useMasters, useStoreWrite } from '../hooks/useStore'
import type { IndentRecord } from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

type IndentLine = {
  item_id: string
  requested_qty: string
  remarks: string
}

type ApprovalLine = {
  indent_item_id: string
  approved_qty: string
}

const blankLine = (): IndentLine => ({ item_id: '', requested_qty: '', remarks: '' })

const statusColor = (status: string) =>
  status === 'ISSUED' ? 'success' : status === 'APPROVED' ? 'info' : status === 'REJECTED' ? 'error' : 'warning'

const StoreIndents: React.FC = () => {
  const [createOpen, setCreateOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [form, setForm] = useState({ department: '', required_date: '', remarks: '' })
  const [lines, setLines] = useState<IndentLine[]>([blankLine()])
  const [selectedIndentId, setSelectedIndentId] = useState('')
  const [approvalLines, setApprovalLines] = useState<ApprovalLine[]>([])
  const [rejectRemarks, setRejectRemarks] = useState('')
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const indents = useIndents()
  const items = useMasters('items')
  const detail = useIndent(selectedIndentId || null)
  const write = useStoreWrite()

  const itemOptions = (items.data || []).map((row) => ({
    value: row.id,
    label: row.name || row.code || row.id,
  }))
  const itemName = (itemId: string) =>
    itemOptions.find((option) => option.value === itemId)?.label || itemId

  useEffect(() => {
    if (detail.data?.items) {
      setApprovalLines(
        detail.data.items.map((item) => ({
          indent_item_id: item.id,
          approved_qty: String(item.approved_qty || item.requested_qty || 0),
        }))
      )
      setRejectRemarks(detail.data.remarks || '')
    }
  }, [detail.data])

  const openCreate = () => {
    setForm({ department: '', required_date: '', remarks: '' })
    setLines([blankLine()])
    setCreateOpen(true)
  }

  const openDetail = (indent: IndentRecord) => {
    setSelectedIndentId(indent.id)
    setDetailOpen(true)
  }

  const save = async () => {
    if (!form.department) {
      setSnack({ message: 'Department is required', severity: 'error' })
      return
    }
    if (lines.some((line) => !line.item_id || !line.requested_qty)) {
      setSnack({ message: 'Every line needs an item and requested quantity', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/indents', {
        department: form.department,
        required_date: form.required_date || undefined,
        remarks: form.remarks || undefined,
        items: lines.map((line) => ({
          item_id: line.item_id,
          requested_qty: Number(line.requested_qty),
          remarks: line.remarks || undefined,
        })),
      })
      setSnack({ message: 'Indent raised', severity: 'success' })
      setCreateOpen(false)
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const approve = async () => {
    setBusy(true)
    try {
      await write('post', `/indents/${selectedIndentId}/approve`, {
        items: approvalLines
          .filter((line) => Number(line.approved_qty) > 0)
          .map((line) => ({
            indent_item_id: line.indent_item_id,
            approved_qty: Number(line.approved_qty),
          })),
      })
      setSnack({ message: 'Indent approved', severity: 'success' })
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const reject = async () => {
    setBusy(true)
    try {
      await write('post', `/indents/${selectedIndentId}/reject`, { remarks: rejectRemarks || undefined })
      setSnack({ message: 'Indent rejected', severity: 'success' })
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const issue = async () => {
    setBusy(true)
    try {
      await write('post', `/indents/${selectedIndentId}/issue`)
      setSnack({ message: 'Indent issued; stock reduced', severity: 'success' })
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const detailStatus = detail.data?.status

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Material indents</Typography>
          <Typography variant="body2" color="text.secondary">
            Raise, approve, reject and issue departmental requests. Issuing posts an indent movement.
          </Typography>
        </Box>
        <Button variant="contained" onClick={openCreate}>Raise indent</Button>
      </Box>

      <Paper>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Indent no.</TableCell>
                <TableCell>Department</TableCell>
                <TableCell>Requested by</TableCell>
                <TableCell>Required date</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(indents.data || []).map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>{row.indent_number}</TableCell>
                  <TableCell>{row.department}</TableCell>
                  <TableCell>{row.requested_by || '—'}</TableCell>
                  <TableCell>{row.required_date || '—'}</TableCell>
                  <TableCell><Chip size="small" color={statusColor(row.status)} label={row.status} /></TableCell>
                  <TableCell align="right">
                    <Button size="small" onClick={() => openDetail(row)}>View</Button>
                  </TableCell>
                </TableRow>
              ))}
              {!indents.isLoading && (indents.data || []).length === 0 && (
                <TableRow><TableCell colSpan={6} align="center">No indents raised yet.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Raise material indent</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
            <TextField
              size="small"
              label="Department"
              value={form.department}
              onChange={(event) => setForm({ ...form, department: event.target.value })}
              required
            />
            <TextField
              size="small"
              type="date"
              label="Required date"
              value={form.required_date}
              onChange={(event) => setForm({ ...form, required_date: event.target.value })}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              size="small"
              label="Remarks"
              value={form.remarks}
              onChange={(event) => setForm({ ...form, remarks: event.target.value })}
            />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Requested items</Typography>
          <DocumentLineEditor
            lines={lines}
            onChange={setLines}
            defaults={blankLine()}
            addLabel="Add indent line"
            fields={[
              { name: 'item_id', label: 'Item', type: 'select', options: itemOptions, required: true },
              { name: 'requested_qty', label: 'Requested qty', type: 'number', required: true },
              { name: 'remarks', label: 'Remarks' },
            ]}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={busy}>Raise indent</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>
          Indent {detail.data?.indent_number || ''}{' '}
          {detailStatus && <Chip size="small" color={statusColor(detailStatus)} label={detailStatus} />}
        </DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          {detail.isLoading && <Typography variant="body2">Loading indent…</Typography>}
          {detail.data && (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                Department: {detail.data.department} · Required: {detail.data.required_date || 'not set'}
              </Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Item</TableCell>
                      <TableCell align="right">Requested</TableCell>
                      <TableCell align="right">Available</TableCell>
                      <TableCell align="right">Approved</TableCell>
                      <TableCell align="right">Issued</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(detail.data.items || []).map((item) => {
                      const approval = approvalLines.find((line) => line.indent_item_id === item.id)
                      return (
                        <TableRow key={item.id}>
                          <TableCell>{itemName(item.item_id)}</TableCell>
                          <TableCell align="right">{item.requested_qty}</TableCell>
                          <TableCell align="right">{item.available_qty}</TableCell>
                          <TableCell align="right">
                            <TextField
                              size="small"
                              type="number"
                              value={approval?.approved_qty ?? item.approved_qty ?? item.requested_qty}
                              onChange={(event) =>
                                setApprovalLines((current) =>
                                  current.map((line) =>
                                    line.indent_item_id === item.id
                                      ? { ...line, approved_qty: event.target.value }
                                      : line
                                  )
                                )
                              }
                              disabled={detailStatus !== 'PENDING'}
                              sx={{ width: 110 }}
                            />
                          </TableCell>
                          <TableCell align="right">{item.issued_qty}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
              {detailStatus === 'PENDING' && (
                <TextField
                  size="small"
                  fullWidth
                  label="Rejection remarks"
                  value={rejectRemarks}
                  onChange={(event) => setRejectRemarks(event.target.value)}
                  sx={{ mt: 2 }}
                />
              )}
              {detail.data.remarks && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                  Remarks: {detail.data.remarks}
                </Typography>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailOpen(false)}>Close</Button>
          {detailStatus === 'PENDING' && (
            <>
              <Button color="error" onClick={reject} disabled={busy}>Reject</Button>
              <Button variant="contained" onClick={approve} disabled={busy}>Approve</Button>
            </>
          )}
          {detailStatus === 'APPROVED' && (
            <Button variant="contained" onClick={issue} disabled={busy}>Issue stock</Button>
          )}
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={5000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? <Alert severity={snack.severity} onClose={() => setSnack(null)}>{snack.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

export default StoreIndents
