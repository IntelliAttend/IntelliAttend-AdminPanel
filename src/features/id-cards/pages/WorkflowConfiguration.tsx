import { useEffect, useState } from 'react'
import { Alert, Box, Button, Card, Checkbox, Chip, CircularProgress, FormControlLabel, Stack, TextField, Typography } from '@mui/material'
import {
  useAdoptPreset, useInstitutionAudit, usePublishedPresets, useUpdateWorkflow, useWorkflow,
} from '../api/hooks'
import { errorMessage } from '../api/types'

const parseRoles = (value: string) => value.split(',').map((item) => item.trim()).filter(Boolean)

export default function WorkflowConfiguration() {
  const workflow = useWorkflow()
  const presets = usePublishedPresets()
  const audit = useInstitutionAudit(10)
  const update = useUpdateWorkflow()
  const adopt = useAdoptPreset()
  const [approvalRequired, setApprovalRequired] = useState(true)
  const [approvers, setApprovers] = useState('')
  const [generators, setGenerators] = useState('')
  const [issuers, setIssuers] = useState('')
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)

  useEffect(() => {
    if (!workflow.data) return
    setApprovalRequired(Boolean(workflow.data.approval_required))
    setApprovers((workflow.data.approver_roles ?? []).join(', '))
    setGenerators((workflow.data.generator_roles ?? []).join(', '))
    setIssuers((workflow.data.issuer_roles ?? []).join(', '))
  }, [workflow.data])

  if (workflow.isLoading) return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress size={24} /></Box>
  if (workflow.error) return <Alert severity="error">{errorMessage(workflow.error)}</Alert>

  const save = async () => {
    if (reason.trim().length < 3) { setFeedback({ text: 'Enter a reason of at least 3 characters.', error: true }); return }
    try {
      await update.mutateAsync({
        workflow: {
          approval_required: approvalRequired,
          approver_roles: parseRoles(approvers),
          generator_roles: parseRoles(generators),
          issuer_roles: parseRoles(issuers),
        },
        reason: reason.trim(),
      })
      setFeedback({ text: 'Local workflow saved. Platform actors were not imposed.', error: false })
      setReason('')
    } catch (err) {
      setFeedback({ text: errorMessage(err), error: true })
    }
  }

  const adoptPreset = async (id: string, code: string) => {
    if (reason.trim().length < 3) { setFeedback({ text: 'Enter a reason before adopting a preset.', error: true }); return }
    try {
      await adopt.mutateAsync({ presetId: id, reason: reason.trim() })
      setFeedback({ text: `Adopted ${code}; you can still customize it below.`, error: false })
      setReason('')
    } catch (err) {
      setFeedback({ text: errorMessage(err), error: true })
    }
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Workflow configuration</Typography>
        <Typography variant="body2" color="text.secondary">
          Define your own approval responsibility. Platform presets are optional starting points only.
        </Typography>
      </Box>
      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Chip size="small" label={workflow.data?.inherited ? 'Platform defaults' : 'Institution workflow'} color={workflow.data?.inherited ? 'default' : 'success'} />
        {workflow.data?.adopted_preset_id && <Chip size="small" label={`Adopted preset: ${workflow.data.adopted_preset_id}`} />}
        {workflow.data?.customized && <Chip size="small" label="Customized locally" />}
      </Stack>

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Stack spacing={2.5}>
          <FormControlLabel control={<Checkbox checked={approvalRequired} onChange={(e) => setApprovalRequired(e.target.checked)} />} label="Approval required before generation" />
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
            <TextField size="small" label="Approver roles" value={approvers} onChange={(e) => setApprovers(e.target.value)} helperText="Comma separated" />
            <TextField size="small" label="Generator roles" value={generators} onChange={(e) => setGenerators(e.target.value)} helperText="Comma separated" />
            <TextField size="small" label="Issuer roles" value={issuers} onChange={(e) => setIssuers(e.target.value)} helperText="Comma separated" />
          </Box>
          <TextField size="small" label="Reason for change" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button variant="contained" onClick={() => void save()} disabled={update.isPending || adopt.isPending} sx={{ textTransform: 'none', alignSelf: 'flex-start' }}>
            {update.isPending ? 'Saving…' : 'Save local workflow'}
          </Button>
        </Stack>
      </Card>

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 1 }}>Optional platform presets</Typography>
        {presets.data?.length ? presets.data.map((preset) => (
          <Stack key={preset.id} direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ py: 0.5 }}>
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{preset.name} · v{preset.version}</Typography>
              <Typography variant="caption" color="text.secondary">{preset.code}</Typography>
            </Box>
            <Button size="small" variant="outlined" disabled={adopt.isPending} onClick={() => void adoptPreset(preset.id, preset.code)} sx={{ textTransform: 'none' }}>Adopt as starting point</Button>
          </Stack>
        )) : <Typography variant="caption" color="text.secondary">No published presets.</Typography>}
      </Card>

      <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 1 }}>Workflow change history</Typography>
        {audit.data?.length ? audit.data.map((row) => (
          <Typography key={row.id} variant="caption" display="block" color="text.secondary">
            {new Date(row.created_at).toLocaleString()} · {row.action} · {row.reason}
          </Typography>
        )) : <Typography variant="caption" color="text.secondary">No changes recorded yet.</Typography>}
      </Card>
    </Stack>
  )
}
