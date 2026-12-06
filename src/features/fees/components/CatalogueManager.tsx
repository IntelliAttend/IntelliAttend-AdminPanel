import { useState } from 'react'
import { Alert, Box, Button, Card, Stack, TextField, Typography } from '@mui/material'
import { useCreateFeeFirm, useCreateFeeHead, useFeeCatalogue } from '../hooks/useFees'

export default function CatalogueManager() {
  const { data: firms = [], isLoading, isError } = useFeeCatalogue()
  const createFirm = useCreateFeeFirm()
  const createHead = useCreateFeeHead()
  const [firm, setFirm] = useState({ code: '', name: '', description: '' })
  const [head, setHead] = useState({ firm_code: '', code: '', name: '', recurrence: 'once' })
  const [msg, setMsg] = useState<string | null>(null)

  const onCreateFirm = async () => {
    setMsg(null)
    try {
      await createFirm.mutateAsync({ code: firm.code, name: firm.name, description: firm.description || null })
      setFirm({ code: '', name: '', description: '' })
      setMsg('Firm created')
    } catch (e: any) { setMsg(e?.response?.data?.detail ?? 'Failed to create firm') }
  }
  const onCreateHead = async () => {
    setMsg(null)
    try {
      await createHead.mutateAsync({ ...head, is_mandatory: true })
      setHead({ firm_code: '', code: '', name: '', recurrence: 'once' })
      setMsg('Head created')
    } catch (e: any) { setMsg(e?.response?.data?.detail ?? 'Failed to create head') }
  }

  return (
    <Stack spacing={2}>
      {msg && <Alert severity={msg.includes('Failed') ? 'error' : 'success'}>{msg}</Alert>}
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
        {firms.map(f => (
          <Box key={f.id} sx={{ mb: 1.5 }}>
            <Typography fontWeight={600}>{f.code} ÔÇö {f.name}</Typography>
            <Typography variant="body2" color="text.secondary">{f.heads.map(h => `${h.code} (${h.recurrence})`).join(', ') || 'No heads'}</Typography>
          </Box>
        ))}
        {!isLoading && firms.length === 0 && <Typography color="text.secondary">No firms yet.</Typography>}
      </Card>
    </Stack>
  )
}
