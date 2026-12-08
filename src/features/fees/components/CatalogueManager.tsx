import { useState } from 'react'
import { Alert, Box, Button, Card, Chip, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import {
  useCreateFeeFirm, useCreateFeeHead, useDeactivateFeeFirm, useDeactivateFeeHead,
  useFeeCatalogue, useUpdateFeeFirm,
} from '../hooks/useFees'

export default function CatalogueManager() {
  const { data: firms = [], isLoading, isError } = useFeeCatalogue()
  const createFirm = useCreateFeeFirm()
  const createHead = useCreateFeeHead()
  const updateFirm = useUpdateFeeFirm()
  const deactivateFirm = useDeactivateFeeFirm()
  const deactivateHead = useDeactivateFeeHead()
  const [firm, setFirm] = useState({ code: '', name: '', description: '' })
  const [head, setHead] = useState({ firm_code: '', code: '', name: '', recurrence: 'once' })
  const [editing, setEditing] = useState<{ code: string; name: string; description: string } | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const fail = (e: any, fallback: string) => {
    const detail = e?.response?.data?.detail
    setMsg(typeof detail === 'string' ? detail : (detail?.message ?? fallback))
  }

  const onCreateFirm = async () => {
    setMsg(null)
    try {
      await createFirm.mutateAsync({ code: firm.code, name: firm.name, description: firm.description || null })
      setFirm({ code: '', name: '', description: '' })
      setMsg('Firm created')
    } catch (e: any) { fail(e, 'Failed to create firm') }
  }
  const onCreateHead = async () => {
    setMsg(null)
    try {
      await createHead.mutateAsync({ ...head, is_mandatory: true })
      setHead({ firm_code: '', code: '', name: '', recurrence: 'once' })
      setMsg('Head created')
    } catch (e: any) { fail(e, 'Failed to create head') }
  }
  const onSaveFirm = async () => {
    if (!editing) return
    setMsg(null)
    try {
      await updateFirm.mutateAsync({ code: editing.code, name: editing.name, description: editing.description })
      setEditing(null)
      setMsg('Firm updated')
    } catch (e: any) { fail(e, 'Failed to update firm') }
  }

  return (
    <Stack spacing={2}>
      {msg && <Alert severity={msg.includes('Failed') || msg.includes('still') || msg.includes('referenced') ? 'error' : 'success'}>{msg}</Alert>}
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Create firm</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField size="small" label="Code" value={firm.code} onChange={e => setFirm({ ...firm, code: e.target.value })} />
          <TextField size="small" label="Name" value={firm.name} onChange={e => setFirm({ ...firm, name: e.target.value })} />
          <TextField size="small" label="Description" value={firm.description} onChange={e => setFirm({ ...firm, description: e.target.value })} />
          <Button variant="contained" onClick={onCreateFirm} disabled={createFirm.isPending}>Add</Button>
        </Stack>
      </Card>
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Create head</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField size="small" label="Firm code" value={head.firm_code} onChange={e => setHead({ ...head, firm_code: e.target.value })} />
          <TextField size="small" label="Code" value={head.code} onChange={e => setHead({ ...head, code: e.target.value })} />
          <TextField size="small" label="Name" value={head.name} onChange={e => setHead({ ...head, name: e.target.value })} />
          <TextField size="small" label="Recurrence" value={head.recurrence} onChange={e => setHead({ ...head, recurrence: e.target.value })} />
          <Button variant="contained" onClick={onCreateHead} disabled={createHead.isPending}>Add</Button>
        </Stack>
      </Card>
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Catalogue</Typography>
        {isLoading && <Typography>Loading...</Typography>}
        {isError && <Typography color="error">Failed to load catalogue.</Typography>}
        {!isLoading && firms.length === 0 && <Typography color="text.secondary">No firms yet.</Typography>}
        {(firms?.length ?? 0) > 0 && (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Firm</TableCell><TableCell>Head</TableCell>
                <TableCell>Recurrence</TableCell><TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {firms?.map(f => (
                f.heads.length === 0
                  ? (
                    <TableRow key={f.id}>
                      <TableCell>{f.code} · {f.name}</TableCell>
                      <TableCell><Chip size="small" label="No heads" variant="outlined" /></TableCell>
                      <TableCell>—</TableCell>
                      <TableCell align="right">
                        <Button size="small" onClick={() => setEditing({ code: f.code, name: f.name, description: f.description ?? '' })}>Edit</Button>
                        <Button size="small" color="error" disabled={deactivateFirm.isPending}
                          onClick={async () => { setMsg(null); try { await deactivateFirm.mutateAsync(f.code); setMsg('Firm deactivated') } catch (e: any) { fail(e, 'Failed to deactivate firm') } }}>
                          Deactivate
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                  : f.heads.map(h => (
                    <TableRow key={`${f.id}-${h.id}`}>
                      <TableCell>{f.code} · {f.name}</TableCell>
                      <TableCell>{h.code} · {h.name}</TableCell>
                      <TableCell>{h.recurrence}</TableCell>
                      <TableCell align="right">
                        <Button size="small" color="error" disabled={deactivateHead.isPending}
                          onClick={async () => { setMsg(null); try { await deactivateHead.mutateAsync(h.code); setMsg('Head deactivated') } catch (e: any) { fail(e, 'Failed to deactivate head') } }}>
                          Deactivate
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {editing && (
        <Card sx={{ p: 2 }}>
          <Typography fontWeight={700} sx={{ mb: 1 }}>Edit firm {editing.code}</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField size="small" label="Name" value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} />
            <TextField size="small" label="Description" value={editing.description} onChange={e => setEditing({ ...editing, description: e.target.value })} />
            <Button variant="contained" onClick={onSaveFirm} disabled={updateFirm.isPending}>Save</Button>
            <Button onClick={() => setEditing(null)}>Cancel</Button>
          </Stack>
        </Card>
      )}
      <Box />
    </Stack>
  )
}
