/** Super Admin operations — tenant identity/entitlements only, never tenant records. */
import { useState } from 'react'
import {
  Alert, alpha, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { Building2 } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage } from '../../id-cards/api/types'
import {
  createInstitution, getInstitution, getMatrix, listAudit, listClients,
  listInstitutions, listSupportSessions, platformKeys, revokeClient,
  rotateClientSecret, setCapability, setClient, setClientScopes,
  setInstitutionStatus, setModule,
} from '../api/platformApi'
import type { PlatformInstitutionDetail } from '../api/platformApi'

const PLANS = ['campus_core', 'smart_campus', 'campus_enterprise']

export default function PlatformOperations() {
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState('')
  const [reason, setReason] = useState('')
  const [actionReason, setActionReason] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const [onboard, setOnboard] = useState({ name: '', slug: '', timezone: 'Asia/Kolkata', plan: 'campus_core' })
  const [secretDialog, setSecretDialog] = useState<{ client: string; secret: string } | null>(null)
  const [scopeInputs, setScopeInputs] = useState<Record<string, string>>({})

  const institutions = useQuery({ queryKey: platformKeys.institutions, queryFn: listInstitutions })
  const audit = useQuery({ queryKey: platformKeys.audit, queryFn: () => listAudit(20) })
  const detail = useQuery({
    queryKey: [...platformKeys.institutions, selectedId],
    queryFn: () => getInstitution(selectedId),
    enabled: Boolean(selectedId),
  })
  const clients = useQuery({
    queryKey: [...platformKeys.clients, selectedId],
    queryFn: () => listClients(selectedId),
    enabled: Boolean(selectedId),
  })
  const matrix = useQuery({
    queryKey: [...platformKeys.matrix, selectedId],
    queryFn: () => getMatrix(selectedId),
    enabled: Boolean(selectedId),
  })
  const sessions = useQuery({ queryKey: ['platform', 'support-sessions'], queryFn: listSupportSessions })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['platform'] })
  const notify = (text: string, error = false) => setFeedback({ text, error })
  const runMutation = useMutation({ mutationFn: (fn: () => Promise<unknown>) => fn() })

  const actionReasonValid = actionReason.trim().length >= 3
  const mutate = (fn: () => Promise<unknown>, success: string) => {
    if (!actionReasonValid) {
      notify('Enter a reason of at least 3 characters in the Institutions card.', true)
      return
    }
    runMutation.mutate(fn, {
      onSuccess: () => { notify(success); invalidate() },
      onError: (err) => notify(errorMessage(err), true),
    })
  }

  const onOnboard = () => {
    if (!onboard.name || !onboard.slug || reason.trim().length < 3) {
      notify('Name, slug and a reason of at least 3 characters are required.', true)
      return
    }
    const payload = { ...onboard, reason: reason.trim() }
    mutate(() => createInstitution(payload), `Institution ${onboard.slug} created.`)
  }

  const onStatus = (status: 'active' | 'suspended' | 'archived') =>
    mutate(() => setInstitutionStatus(selectedId, status, actionReason.trim()), `Institution is now ${status}.`)

  const onModule = (moduleCode: string, enabled: boolean) =>
    mutate(() => setModule(selectedId, moduleCode, enabled, actionReason.trim()), `Module ${moduleCode} updated.`)

  const onClient = (clientCode: string, enabled: boolean) =>
    mutate(() => setClient(selectedId, clientCode, enabled, actionReason.trim()), `Client ${clientCode} updated.`)

  const onCapability = (persona: string, capability: string, allowed: boolean) =>
    mutate(() => setCapability(selectedId, persona, capability, allowed, actionReason.trim()), `${capability} updated.`)

  const onRotate = (clientCode: string) => {
    if (!actionReasonValid) { notify('Enter a reason of at least 3 characters in the Institutions card.', true); return }
    runMutation.mutate(
      () => rotateClientSecret(selectedId, clientCode, actionReason.trim()),
      {
        onSuccess: (result) => {
          setSecretDialog({ client: clientCode, secret: (result as { secret: string }).secret })
          notify(`New secret for ${clientCode} generated. Save it now.`)
          invalidate()
        },
        onError: (err) => notify(errorMessage(err), true),
      },
    )
  }

  const onSaveScopes = (clientCode: string) => {
    const scopes = (scopeInputs[clientCode] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
    mutate(() => setClientScopes(selectedId, clientCode, scopes, actionReason.trim()), `Scopes saved for ${clientCode}.`)
  }

  const onRevoke = (clientCode: string) =>
    mutate(() => revokeClient(selectedId, clientCode, actionReason.trim()), `Client ${clientCode} revoked.`)

  const d: PlatformInstitutionDetail | undefined = detail.data

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
        <Box sx={{
          width: 42, height: 42, borderRadius: 2, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          bgcolor: alpha('#0d9488', 0.12), color: '#0d9488',
        }}>
          <Building2 size={21} />
        </Box>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Platform operations</Typography>
          <Typography variant="body2" color="text.secondary">
            Institution identity, entitlements and capability governance. No tenant student, staff, ID card or RFID data is available here.
          </Typography>
        </Box>
      </Box>

      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 2 }}>Onboard institution</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexWrap="wrap" useFlexGap>
          <TextField label="Name" value={onboard.name} onChange={(e) => setOnboard({ ...onboard, name: e.target.value })} size="small" />
          <TextField label="Slug" value={onboard.slug} onChange={(e) => setOnboard({ ...onboard, slug: e.target.value.toLowerCase() })} size="small" />
          <TextField label="Timezone" value={onboard.timezone} onChange={(e) => setOnboard({ ...onboard, timezone: e.target.value })} size="small" />
          <TextField select label="Plan" value={onboard.plan} onChange={(e) => setOnboard({ ...onboard, plan: e.target.value })}
            size="small" InputLabelProps={{ shrink: true }} sx={{ minWidth: 160 }}>
            {PLANS.map((plan) => <MenuItem key={plan} value={plan}>{plan}</MenuItem>)}
          </TextField>
          <Button variant="contained" onClick={onOnboard} sx={{ textTransform: 'none' }}>Create institution</Button>
        </Stack>
        <TextField
          label="Reason for this change" value={reason}
          onChange={(e) => setReason(e.target.value)}
          size="small" fullWidth sx={{ mt: 2 }}
          helperText="Required for onboarding and every change below."
        />
      </Card>

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 2 }}>Institutions</Typography>
        <TextField
          select label="Institution" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}
          size="small" sx={{ minWidth: 260, mb: 2 }}
        >
          <MenuItem value="">— select —</MenuItem>
          {(institutions.data ?? []).map((inst) => (
            <MenuItem key={inst.id} value={inst.id}>{inst.name} ({inst.id}) · {inst.status}</MenuItem>
          ))}
        </TextField>
        <TextField
          size="small" fullWidth sx={{ mb: 2 }}
          label="Reason for institution actions"
          value={actionReason}
          onChange={(e) => setActionReason(e.target.value)}
          helperText="Required for activate, suspend, module, client, capability and credential actions."
        />
        {feedback && (
          <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)} sx={{ mb: 2 }}>
            {feedback.text}
          </Alert>
        )}
        {!selectedId && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            Select an institution to manage its modules, clients and capabilities.
          </Typography>
        )}
        {selectedId && d && (
          <Stack direction="row" spacing={1} sx={{ mb: 2 }} alignItems="center" flexWrap="wrap" useFlexGap>
            <Chip size="small" label={`Plan: ${d.plan_code ?? '—'}`} />
            <Chip size="small" label={`Modules: ${d.modules.length}`} />
            <Button size="small" disabled={!actionReasonValid} onClick={() => onStatus('active')}>Activate</Button>
            <Button size="small" color="warning" disabled={!actionReasonValid} onClick={() => onStatus('suspended')}>Suspend</Button>
            {!actionReasonValid && (
              <Typography variant="caption" color="warning.main">Enter a reason above to enable these actions.</Typography>
            )}
          </Stack>
        )}
        {selectedId && d && (
          <Box sx={{ maxHeight: 260, overflowY: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow><TableCell sx={{ fontWeight: 700 }}>Module</TableCell><TableCell align="right" sx={{ fontWeight: 700 }}>Enabled</TableCell></TableRow></TableHead>
              <TableBody>
                {d.modules.map((module) => (
                  <TableRow key={module.module_code}>
                    <TableCell>{module.module_code}</TableCell>
                    <TableCell align="right">
                      <Button size="small" disabled={!actionReasonValid} onClick={() => onModule(module.module_code, !module.enabled)}>
                        {module.enabled ? 'Disable' : 'Enable'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Card>

      {selectedId && (
        <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontWeight: 700, mb: 2 }}>Clients & functions</Typography>
          <Table size="small">
            <TableHead><TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Client</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Credentials / scopes</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Action</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {(clients.data ?? []).map((client) => (
                <TableRow key={client.code}>
                  <TableCell>
                    {client.name} · {client.code}
                    <Typography variant="caption" color="text.secondary" display="block">
                      {client.status}{client.has_credential ? ' · credential set' : ' · no credential'}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ minWidth: 260 }}>
                    <TextField
                      size="small" fullWidth
                      label="Allowed functions (comma separated)"
                      value={scopeInputs[client.code] ?? client.scopes.join(', ')}
                      onChange={(e) => setScopeInputs({ ...scopeInputs, [client.code]: e.target.value })}
                    />
                    <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                      <Button size="small" disabled={!actionReasonValid} onClick={() => onSaveScopes(client.code)}>Save scopes</Button>
                      <Button size="small" disabled={!actionReasonValid} onClick={() => onRotate(client.code)}>Rotate secret</Button>
                      <Button size="small" color="error" disabled={!actionReasonValid} onClick={() => onRevoke(client.code)}>Revoke</Button>
                    </Stack>
                  </TableCell>
                  <TableCell align="right">
                    <Button size="small" disabled={!actionReasonValid} onClick={() => onClient(client.code, !client.enabled)}>
                      {client.enabled ? 'Disable' : 'Enable'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Box sx={{ mt: 2 }}>
            <Typography sx={{ fontWeight: 700, mb: 1 }}>Capability matrix</Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
              Click a capability to toggle it. Enter the action reason above first.
            </Typography>
            {matrix.data?.personas.map((persona) => (
              <Box key={persona} sx={{ mb: 1.5 }}>
                <Typography variant="caption" color="text.secondary">{persona}</Typography>
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                  {Object.entries(matrix.data?.matrix[persona] ?? {}).map(([capability, allowed]) => (
                    <Chip
                      key={capability} size="small" label={capability}
                      color={allowed ? 'success' : 'default'}
                      disabled={!actionReasonValid}
                      onClick={() => onCapability(persona, capability, !allowed)}
                    />
                  ))}
                </Stack>
              </Box>
            ))}
          </Box>
        </Card>
      )}

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 2 }}>Support sessions</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Requests are approved by the Institution Admin. Approved sessions expose platform metadata diagnostics only — never tenant records.
        </Typography>
        <Table size="small">
          <TableHead><TableRow><TableCell>Institution</TableCell><TableCell>Status</TableCell><TableCell>Reason</TableCell><TableCell>Expires</TableCell></TableRow></TableHead>
          <TableBody>
            {(sessions.data ?? []).map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.institution_id}</TableCell>
                <TableCell><Chip size="small" label={row.status} /></TableCell>
                <TableCell>{row.reason}</TableCell>
                <TableCell>{row.expires_at ? new Date(row.expires_at).toLocaleString() : '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 2 }}>Recent platform audit</Typography>
        <Table size="small">
          <TableHead><TableRow><TableCell>When</TableCell><TableCell>Actor</TableCell><TableCell>Action</TableCell><TableCell>Reason</TableCell><TableCell>Tenant</TableCell></TableRow></TableHead>
          <TableBody>
            {(audit.data ?? []).map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.at ? new Date(row.at).toLocaleString() : '—'}</TableCell>
                <TableCell>{row.actor}</TableCell>
                <TableCell>{row.action}</TableCell>
                <TableCell>{row.reason ?? '—'}</TableCell>
                <TableCell>{row.tenant ?? '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={Boolean(secretDialog)} onClose={() => setSecretDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>New client secret — {secretDialog?.client}</DialogTitle>
        <DialogContent dividers>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Copy this secret now. It is shown only once; the server stores only its hash.
          </Alert>
          <Box sx={{ fontFamily: 'monospace', fontSize: '0.84rem', p: 2, borderRadius: 2, bgcolor: 'action.hover', wordBreak: 'break-all' }}>
            {secretDialog?.secret}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button variant="contained" onClick={() => setSecretDialog(null)}>Done</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
