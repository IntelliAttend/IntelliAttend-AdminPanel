import React, { useState } from 'react'
import { Box, Typography, Button, Stack, TextField, Table, TableHead, TableBody, TableRow, TableCell, Paper, Chip, Select, MenuItem } from '@mui/material'
import apiClient from '@shared/lib/apiClient'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

const SlotGridBuilder: React.FC = () => {
  const qc = useQueryClient()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [periods, setPeriods] = useState([{ period_number: 1, label: 'Period 1', start: '09:30', end: '10:20', kind: 'class', sort_order: 1 }])

  const { data: grids = [] } = useQuery({
    queryKey: ['period-grids'],
    queryFn: async () => (await apiClient.get('/api/v2/admin/period-grids')).data,
  })

  const [validationErrors, setValidationErrors] = useState<string[]>([])

  const createGrid = useMutation({
    mutationFn: async () => {
      const errs: string[] = []
      const sorted = [...periods].sort((a, b) => a.start.localeCompare(b.start))
      for (const p of sorted) {
        if (p.start >= p.end) errs.push(`${p.label}: start must be before end`)
      }
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].start < sorted[i - 1].end) errs.push(`Overlap: ${sorted[i - 1].label} and ${sorted[i].label}`)
      }
      if (errs.length) { setValidationErrors(errs); throw new Error(errs.join('; ')) }
      setValidationErrors([])
      return (await apiClient.post('/api/v2/admin/period-grids', { code, name, periods })).data
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['period-grids'] }); setCode(''); setName('') },
    onError: (e: any) => setValidationErrors([e.message || 'Failed to create grid']),
  })

  const updatePeriods = useMutation({
    mutationFn: async (gridId: string) => (await apiClient.put(`/api/v2/admin/period-grids/${gridId}/periods`, { periods })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['period-grids'] }),
  })

  const addPeriod = () => setPeriods([...periods, { period_number: periods.length + 1, label: `Period ${periods.length + 1}`, start: '10:20', end: '11:10', kind: 'class', sort_order: periods.length + 1 }])

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ mb: 2 }}>Slot Grid Builder (Period Definitions)</Typography>
      <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
        <TextField label="Grid Code" size="small" value={code} onChange={(e) => setCode(e.target.value)} />
        <TextField label="Grid Name" size="small" value={name} onChange={(e) => setName(e.target.value)} />
        <Button variant="contained" onClick={() => createGrid.mutate()} disabled={!code || !name}>Create Grid</Button>
      </Stack>

      <Typography variant="subtitle1" sx={{ mb: 1 }}>Periods</Typography>
      <Table size="small" component={Paper} sx={{ mb: 2 }}>
        <TableHead>
          <TableRow>
            <TableCell>#</TableCell>
            <TableCell>Label</TableCell>
            <TableCell>Start</TableCell>
            <TableCell>End</TableCell>
            <TableCell>Kind</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {periods.map((p, idx) => (
            <TableRow key={idx}>
              <TableCell><TextField size="small" type="number" value={p.period_number} onChange={(e) => { const n = [...periods]; n[idx].period_number = Number(e.target.value); setPeriods(n) }} /></TableCell>
              <TableCell><TextField size="small" value={p.label} onChange={(e) => { const n = [...periods]; n[idx].label = e.target.value; setPeriods(n) }} /></TableCell>
              <TableCell><TextField size="small" value={p.start} onChange={(e) => { const n = [...periods]; n[idx].start = e.target.value; setPeriods(n) }} /></TableCell>
              <TableCell><TextField size="small" value={p.end} onChange={(e) => { const n = [...periods]; n[idx].end = e.target.value; setPeriods(n) }} /></TableCell>
              <TableCell>
                <Select size="small" value={p.kind} onChange={(e) => { const n = [...periods]; n[idx].kind = e.target.value; setPeriods(n) }}>
                  <MenuItem value="class">class</MenuItem>
                  <MenuItem value="break">break</MenuItem>
                  <MenuItem value="lab">lab</MenuItem>
                </Select>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Button size="small" onClick={addPeriod} sx={{ mb: 3 }}>Add Period</Button>

      {validationErrors.length > 0 && (
        <Box sx={{ mb: 2, p: 1.5, bgcolor: 'error.light', borderRadius: 1 }}>
          {validationErrors.map((e, i) => <Typography key={i} color="error" variant="body2">{e}</Typography>)}
        </Box>
      )}

      <Typography variant="h6" sx={{ mb: 1 }}>Existing Grids</Typography>
      {grids.map((g: any) => (
        <Box key={g.id} sx={{ mb: 2, p: 2, border: '1px solid #ddd', borderRadius: 1 }}>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 1 }}>
            <Chip label={g.code} />
            <Typography fontWeight={700}>{g.name}</Typography>
            <Button size="small" variant="outlined" onClick={() => updatePeriods.mutate(g.id)}>Save Periods</Button>
          </Stack>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>#</TableCell><TableCell>Label</TableCell><TableCell>Start</TableCell><TableCell>End</TableCell><TableCell>Kind</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {g.periods.map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell>{p.period_number}</TableCell>
                  <TableCell>{p.label}</TableCell>
                  <TableCell>{p.start}</TableCell>
                  <TableCell>{p.end}</TableCell>
                  <TableCell>{p.kind}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      ))}
    </Box>
  )
}

export default SlotGridBuilder