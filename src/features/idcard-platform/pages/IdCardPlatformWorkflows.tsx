import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Checkbox, Chip, CircularProgress, FormControlLabel,
  Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import {
  archivePreset, createPreset, idcardPlatformKeys, listPresets,
  platformErrorMessage, publishPreset,
} from '../api/idcardPlatformApi'
import {
  emptyPresetForm, presetToPayload, validatePresetForm,
} from '../utils/governanceForm'
import type { WorkflowPresetFormValues } from '../types'

export default function IdCardPlatformWorkflows() {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<WorkflowPresetFormValues>(emptyPresetForm)
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const presets = useQuery({ queryKey: idcardPlatformKeys.presets, queryFn: listPresets })
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.presets })

  const create = useMutation({
    mutationFn: async () => {
      const error = validatePresetForm(form)
      if (error) throw new Error(error)
      return createPreset(presetToPayload(form))
    },
    onSuccess: () => { setFeedback({ text: 'Workflow preset draft created. Institutions may adopt it optionally.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })
  const publish = useMutation({
    mutationFn: publishPreset,
    onSuccess: () => { setFeedback({ text: 'Preset published; its configuration is now immutable.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })
  const archive = useMutation({
    mutationFn: archivePreset,
    onSuccess: () => { setFeedback({ text: 'Preset archived.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Workflow presets</Typography>
        <Typography variant="body2" color="text.secondary">
          Optional starting configurations only. Institutions choose their own approvers and local RFID policies.
        </Typography>
      </Box>
      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Card sx={{ p: 3, boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
        <Stack spacing={2}>
          <Typography sx={{ fontWeight: 700 }}>New preset draft</Typography>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <TextField size="small" label="Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            <TextField size="small" label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Box>
          <TextField size="small" label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <TextField size="small" label="Allowed transitions (comma separated)" value={form.allowed_transitions} onChange={(e) => setForm({ ...form, allowed_transitions: e.target.value })} />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            <FormControlLabel control={<Checkbox size="small" checked={form.approval_required} onChange={(e) => setForm({ ...form, approval_required: e.target.checked })} />} label="Approval required" />
            <FormControlLabel control={<Checkbox size="small" checked={form.generate_before_issue} onChange={(e) => setForm({ ...form, generate_before_issue: e.target.checked })} />} label="Generate before issue" />
          </Box>
          <Button variant="contained" disabled={create.isPending} onClick={() => create.mutate()} sx={{ textTransform: 'none', alignSelf: 'flex-start' }}>Create draft</Button>
        </Stack>
      </Card>

      <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, overflow: 'hidden' }}>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Preset</TableCell><TableCell>Version</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {presets.isLoading ? (
                <TableRow><TableCell colSpan={4}><CircularProgress size={18} /></TableCell></TableRow>
              ) : presets.error ? (
                <TableRow><TableCell colSpan={4}><Alert severity="error">{platformErrorMessage(presets.error)}</Alert></TableCell></TableRow>
              ) : (presets.data ?? []).map((preset) => (
                <TableRow key={preset.id}>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{preset.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{preset.code}</Typography>
                  </TableCell>
                  <TableCell>v{preset.version}</TableCell>
                  <TableCell><Chip size="small" label={preset.status} /></TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                      <Button size="small" disabled={preset.status !== 'DRAFT' || publish.isPending} onClick={() => publish.mutate(preset.id)}>Publish</Button>
                      <Button size="small" color="error" disabled={preset.status === 'ARCHIVED' || archive.isPending} onClick={() => archive.mutate(preset.id)}>Archive</Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Card>
    </Stack>
  )
}
