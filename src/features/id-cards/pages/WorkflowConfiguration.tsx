import { useEffect, useState, type ReactNode } from 'react'
import {
  Alert, alpha, Box, Button, Card, Checkbox, Chip, CircularProgress, FormControlLabel,
  Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, useTheme,
} from '@mui/material'
import {
  useAdoptPreset, useInstitutionAudit, usePublishedPresets, useUpdateWorkflow, useWorkflow,
} from '../api/hooks'
import { errorMessage } from '../api/types'
import { useFeedback } from '@shared/hooks/useFeedback'
import { GitBranch, CheckCircle2, UserCheck, Printer, Layers, History } from 'lucide-react'

const parseRoles = (value: string) => value.split(',').map((item) => item.trim()).filter(Boolean)

function SectionCard({ title, icon, border, headerBg, bgcolor, children }: {
  title: string; icon: ReactNode; border: string; headerBg: string; bgcolor: string; children: ReactNode
}) {
  return (
    <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', bgcolor }}>
      <Box sx={{ p: 2, borderBottom: `1px solid ${border}`, bgcolor: headerBg, display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Box sx={{ width: 30, height: 30, borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha('#0d9488', 0.12), color: '#0d9488' }}>
          {icon}
        </Box>
        <Typography sx={{ fontWeight: 700 }}>{title}</Typography>
      </Box>
      <Box sx={{ p: 3 }}>{children}</Box>
    </Card>
  )
}

export default function WorkflowConfiguration() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1c' : '#f8fafc'
  const brandTeal = '#0d9488'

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
  const { feedback, show, clear: clearFeedback } = useFeedback()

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
    if (reason.trim().length < 3) { show('Enter a reason of at least 3 characters.', true); return }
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
      show('Local workflow saved. Platform actors were not imposed.')
      setReason('')
    } catch (err) {
      show(errorMessage(err), true)
    }
  }

  const adoptPreset = async (id: string, code: string) => {
    if (reason.trim().length < 3) { show('Enter a reason before adopting a preset.', true); return }
    try {
      await adopt.mutateAsync({ presetId: id, reason: reason.trim() })
      show(`Adopted ${code}; you can still customize it below.`)
      setReason('')
    } catch (err) {
      show(errorMessage(err), true)
    }
  }

  const metrics = [
    { label: 'Approval step', value: approvalRequired ? 'Required' : 'Not required', icon: <CheckCircle2 size={18} />, color: brandTeal },
    { label: 'Approver roles', value: parseRoles(approvers).length, icon: <UserCheck size={18} />, color: '#10b981' },
    { label: 'Issuer roles', value: parseRoles(issuers).length, icon: <Printer size={18} />, color: '#0284c7' },
  ]

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
        <Box sx={{ width: 42, height: 42, borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(brandTeal, 0.12), color: brandTeal }}>
          <GitBranch size={21} />
        </Box>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Workflow configuration</Typography>
          <Typography variant="body2" color="text.secondary">
            Define your own approval responsibility. Platform presets are optional starting points only.
          </Typography>
        </Box>
      </Box>
      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={clearFeedback}>{feedback.text}</Alert>}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
        {metrics.map((metric) => (
          <Card key={metric.label} sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#fff', display: 'flex', alignItems: 'center', gap: 1.75 }}>
            <Box sx={{ width: 38, height: 38, borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(metric.color, 0.12), color: metric.color }}>
              {metric.icon}
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '1.1rem' }}>{metric.value}</Typography>
              <Typography variant="caption" color="text.secondary">{metric.label}</Typography>
            </Box>
          </Card>
        ))}
      </Box>

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Chip size="small" label={workflow.data?.inherited ? 'Platform defaults' : 'Institution workflow'} color={workflow.data?.inherited ? 'default' : 'success'} />
        {workflow.data?.adopted_preset_id && <Chip size="small" label={`Adopted preset: ${workflow.data.adopted_preset_id}`} />}
        {workflow.data?.customized && <Chip size="small" label="Customized locally" />}
      </Stack>

      <SectionCard border={border} headerBg={headerBg} bgcolor={isDark ? '#121212' : '#fff'} title="Local workflow" icon={<GitBranch size={16} />}>
        <Stack spacing={2.5}>
          <FormControlLabel control={<Checkbox checked={approvalRequired} onChange={(e) => setApprovalRequired(e.target.checked)} />} label="Approval required before generation" />
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
            <TextField size="small" label="Approver roles" value={approvers} onChange={(e) => setApprovers(e.target.value)} helperText="Comma separated" />
            <TextField size="small" label="Generator roles" value={generators} onChange={(e) => setGenerators(e.target.value)} helperText="Comma separated" />
            <TextField size="small" label="Issuer roles" value={issuers} onChange={(e) => setIssuers(e.target.value)} helperText="Comma separated" />
          </Box>
          <TextField
            size="small" label="Reason for change" value={reason}
            onChange={(e) => setReason(e.target.value)} fullWidth
            helperText="Required to save the workflow or adopt a preset."
          />
          <Button variant="contained" onClick={() => void save()} disabled={update.isPending || adopt.isPending || reason.trim().length < 3} sx={{ textTransform: 'none', alignSelf: 'flex-start' }}>
            {update.isPending ? 'Saving…' : 'Save local workflow'}
          </Button>
        </Stack>
      </SectionCard>

      <SectionCard border={border} headerBg={headerBg} bgcolor={isDark ? '#121212' : '#fff'} title="Optional platform presets" icon={<Layers size={16} />}>
        {presets.data?.length ? (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow sx={{ bgcolor: headerBg }}>
                <TableCell sx={{ fontWeight: 700 }}>Preset</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Code</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Action</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {presets.data.map((preset) => (
                  <TableRow key={preset.id} hover>
                    <TableCell>{preset.name} · v{preset.version}</TableCell>
                    <TableCell>{preset.code}</TableCell>
                    <TableCell align="right">
                      <Button size="small" variant="outlined" disabled={adopt.isPending || reason.trim().length < 3}
                        onClick={() => void adoptPreset(preset.id, preset.code)} sx={{ textTransform: 'none' }}>
                        Adopt as starting point
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        ) : <Typography variant="caption" color="text.secondary">No published presets.</Typography>}
      </SectionCard>

      <SectionCard border={border} headerBg={headerBg} bgcolor={isDark ? '#121212' : '#fff'} title="Workflow change history" icon={<History size={16} />}>
        {audit.data?.length ? (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow sx={{ bgcolor: headerBg }}>
                <TableCell sx={{ fontWeight: 700 }}>When</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Action</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Reason</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Actor</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {audit.data.map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>{new Date(row.created_at).toLocaleString()}</TableCell>
                    <TableCell>{row.action}</TableCell>
                    <TableCell>{row.reason || '—'}</TableCell>
                    <TableCell>{row.actor_email ?? row.actor_id}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        ) : <Typography variant="caption" color="text.secondary">No changes recorded yet.</Typography>}
      </SectionCard>
    </Stack>
  )
}
