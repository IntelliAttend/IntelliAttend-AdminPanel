import { useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, alpha, Box, Button, Card, Checkbox, Chip, CircularProgress, FormControlLabel,
  MenuItem, Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField,
  Typography, useTheme,
} from '@mui/material'
import {
  useAccessMatrix, useInstitutionAudit, useInstitutionSettings, useSetAccessCapability,
  useTenantFeatures, useUpdateInstitutionSettings,
} from '../api/hooks'
import { errorMessage } from '../api/types'
import { useFeedback } from '@shared/hooks/useFeedback'
import {
  approveSupportRequest, denySupportRequest, listSupportRequests,
} from '../../platform/api/supportApi'
import { compactMenuItemSx, compactSelectSx } from '../utils/selectStyles'
import {
  CreditCard, QrCode, Settings2, ShieldCheck, LifeBuoy, History, Users,
} from 'lucide-react'

const AUDIENCES = ['student_floral', 'student_vehicles', 'student_hero', 'student_professional', 'professional', 'visitor']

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

export default function InstitutionSettings() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1c' : '#f8fafc'
  const brandTeal = '#0d9488'

  const settings = useInstitutionSettings()
  const features = useTenantFeatures()
  const audit = useInstitutionAudit(10)
  const accessMatrix = useAccessMatrix()
  const setCapability = useSetAccessCapability()
  const update = useUpdateInstitutionSettings()
  const [persona, setPersona] = useState('')
  const [group, setGroup] = useState('all')
  const [delegationReason, setDelegationReason] = useState('')
  const [prefix, setPrefix] = useState('')
  const [audiences, setAudiences] = useState<string[]>([])
  const [expiry, setExpiry] = useState(300)
  const [qrEnabled, setQrEnabled] = useState(true)
  const [reason, setReason] = useState('')
  const [supportReason, setSupportReason] = useState('')
  const { feedback, show, clear: clearFeedback } = useFeedback()
  const queryClient = useQueryClient()
  const supportRequests = useQuery({ queryKey: ['support-requests'], queryFn: listSupportRequests })
  const supportMutation = useMutation({
    mutationFn: ({ id, approve, reason }: { id: string; approve: boolean; reason: string }) =>
      approve ? approveSupportRequest(id, 30, reason) : denySupportRequest(id, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['support-requests'] })
      show('Support request updated.')
    },
    onError: (err) => show(errorMessage(err), true),
  })

  useEffect(() => {
    if (!settings.data) return
    setPrefix(settings.data.id_code_prefix)
    setAudiences(settings.data.enabled_audiences)
    const qr = settings.data.qr_settings || {}
    setExpiry(Number(qr.expiry_seconds ?? 300))
    setQrEnabled(Boolean(qr.enabled ?? true))
  }, [settings.data])

  useEffect(() => {
    if (!persona && accessMatrix.data?.personas.length) setPersona(accessMatrix.data.personas[0])
  }, [accessMatrix.data, persona])

  if (settings.isLoading) return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress size={24} /></Box>
  if (settings.error) return <Alert severity="error">{errorMessage(settings.error)}</Alert>

  const validate = () => {
    if (!/^[A-Z]{2,6}$/.test(prefix)) return 'Prefix must be 2–6 uppercase letters.'
    if (audiences.length === 0) return 'Select at least one audience.'
    if (reason.trim().length < 3) return 'A reason of at least 3 characters is required.'
    return null
  }

  const save = async () => {
    const error = validate()
    if (error) { show(error, true); return }
    try {
      await update.mutateAsync({
        id_code_prefix: prefix,
        enabled_audiences: audiences,
        qr_settings: { enabled: qrEnabled, expiry_seconds: expiry },
        reason: reason.trim(),
      })
      show('Institution settings saved and audited.')
      setReason('')
    } catch (err) {
      show(errorMessage(err), true)
    }
  }

  const qrFeature = features.data?.find((item) => item.code === 'qr')
  const maxExpiry = Number((settings.data?.qr_settings || {}).expiry_seconds ?? 300)
  const personaCapabilities = persona ? accessMatrix.data?.matrix[persona] ?? {} : {}
  const capabilityGroups = ['all', ...new Set(Object.keys(personaCapabilities).map((cap) => cap.split('.')[0]))]
  const visibleCapabilities = Object.keys(personaCapabilities)
    .filter((cap) => group === 'all' || cap.split('.')[0] === group)

  const toggleCapability = async (capability: string, allowed: boolean) => {
    try {
      await setCapability.mutateAsync({
        persona, capability, allowed,
        reason: delegationReason.trim() || `${persona}: ${capability} = ${allowed}`,
      })
      setDelegationReason('')
      show(`${capability} ${allowed ? 'granted to' : 'revoked from'} ${persona}.`)
    } catch (err) {
      show(errorMessage(err), true)
    }
  }

  const metrics = [
    { label: 'Card prefix', value: prefix || '—', icon: <CreditCard size={18} />, color: brandTeal },
    { label: 'QR status', value: qrEnabled ? 'Enabled' : 'Disabled', icon: <QrCode size={18} />, color: '#10b981' },
    { label: 'Max QR expiry', value: `${maxExpiry}s`, icon: <ShieldCheck size={18} />, color: '#0284c7' },
  ]

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
        <Box sx={{ width: 42, height: 42, borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(brandTeal, 0.12), color: brandTeal }}>
          <Settings2 size={21} />
        </Box>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Institution settings</Typography>
          <Typography variant="body2" color="text.secondary">
            Local settings inherit platform defaults. Platform restrictions cannot be overridden here.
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
        <Chip size="small" label={settings.data?.inherited ? 'Inherited platform defaults' : 'Institution override saved'} color={settings.data?.inherited ? 'default' : 'success'} />
        <Chip size="small" label={`QR feature: ${qrFeature?.enabled ? 'available' : 'disabled'}`} />
        <Chip size="small" label={`Audiences: ${audiences.length}`} />
      </Stack>

      <SectionCard border={border} headerBg={headerBg} bgcolor={isDark ? '#121212' : '#fff'} title="Card identity & QR" icon={<CreditCard size={16} />}>
        <Stack spacing={2.5}>
          <TextField size="small" label="Card number prefix" value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} sx={{ maxWidth: 220 }} />
          <Box>
            <Typography variant="caption" color="text.secondary">Allowed card audiences (platform-approved subset)</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
              {AUDIENCES.map((item) => (
                <Chip
                  key={item}
                  size="small"
                  label={item}
                  color={audiences.includes(item) ? 'primary' : 'default'}
                  variant={audiences.includes(item) ? 'filled' : 'outlined'}
                  onClick={() => setAudiences((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])}
                />
              ))}
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <FormControlLabel control={<Checkbox checked={qrEnabled} disabled={!qrFeature?.enabled} onChange={(e) => setQrEnabled(e.target.checked)} />} label="QR codes enabled locally" />
            <TextField size="small" type="number" label="QR expiry (seconds)" value={expiry} onChange={(e) => setExpiry(Number(e.target.value))} disabled={!qrEnabled} inputProps={{ max: maxExpiry }} />
          </Box>
          <TextField size="small" label="Reason for change" value={reason} onChange={(e) => setReason(e.target.value)} fullWidth />
          <Button variant="contained" onClick={() => void save()} disabled={update.isPending} sx={{ textTransform: 'none', alignSelf: 'flex-start' }}>
            {update.isPending ? 'Saving…' : 'Save settings'}
          </Button>
        </Stack>
      </SectionCard>

      <SectionCard border={border} headerBg={headerBg} bgcolor={isDark ? '#121212' : '#fff'} title="Access delegation" icon={<Users size={16} />}>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            Grant or revoke capabilities for a role in this institution. Changes are audited and take effect on the next request.
          </Typography>
          {accessMatrix.error && <Alert severity="error">{errorMessage(accessMatrix.error)}</Alert>}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField select label="Role / persona" value={persona} onChange={(event) => setPersona(event.target.value)}
              InputLabelProps={{ shrink: true }} sx={compactSelectSx}>
              {(accessMatrix.data?.personas ?? []).map((item) => (
                <MenuItem key={item} value={item} sx={compactMenuItemSx}>{item}</MenuItem>
              ))}
            </TextField>
            <TextField select label="Capability group" value={group} onChange={(event) => setGroup(event.target.value)}
              InputLabelProps={{ shrink: true }} sx={compactSelectSx}>
              {capabilityGroups.map((item) => <MenuItem key={item} value={item} sx={compactMenuItemSx}>{item}</MenuItem>)}
            </TextField>
            <TextField
              label="Reason for change" value={delegationReason}
              onChange={(event) => setDelegationReason(event.target.value)} fullWidth
              helperText="Required before toggling capabilities below."
            />
          </Stack>
          <Box sx={{ maxHeight: 340, overflowY: 'auto', border: '1px solid', borderColor: border, borderRadius: 2 }}>
            <Table size="small" stickyHeader>
              <TableHead><TableRow sx={{ bgcolor: headerBg }}>
                <TableCell sx={{ fontWeight: 700 }}>Capability</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Allowed</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {visibleCapabilities.map((cap) => (
                  <TableRow key={cap} hover>
                    <TableCell sx={{ fontSize: '0.82rem' }}>{cap}</TableCell>
                    <TableCell align="right">
                      <Switch size="small" checked={Boolean(personaCapabilities[cap])}
                        disabled={setCapability.isPending || delegationReason.trim().length < 3}
                        onChange={(event) => void toggleCapability(cap, event.target.checked)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <Chip size="small" label={`Template: ${accessMatrix.data?.template ?? '—'}`} />
        </Stack>
      </SectionCard>

      <SectionCard border={border} headerBg={headerBg} bgcolor={isDark ? '#121212' : '#fff'} title="Platform support requests" icon={<LifeBuoy size={16} />}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Approved requests allow time-limited access to platform metadata only — never this institution&apos;s student, staff, card or RFID records.
        </Typography>
        <TextField
          size="small" fullWidth sx={{ mb: 2 }}
          label="Reason for approval / denial"
          value={supportReason}
          onChange={(e) => setSupportReason(e.target.value)}
          helperText="Required for each support decision."
        />
        {!supportRequests.data?.length ? (
          <Typography variant="caption" color="text.secondary">No support requests.</Typography>
        ) : (
          <Stack spacing={1}>
            {supportRequests.data?.map((request) => (
              <Stack key={request.id} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}
                sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: border, bgcolor: headerBg }}>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{request.reason}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {request.status} · requested by {request.requested_by_email ?? request.requested_by}
                  </Typography>
                </Box>
                <Button size="small" variant="outlined" disabled={request.status !== 'PENDING' || supportMutation.isPending || supportReason.trim().length < 3}
                  onClick={() => supportMutation.mutate({ id: request.id, approve: true, reason: supportReason.trim() })}>
                  Approve 30 min
                </Button>
                <Button size="small" color="error" disabled={request.status !== 'PENDING' || supportMutation.isPending || supportReason.trim().length < 3}
                  onClick={() => supportMutation.mutate({ id: request.id, approve: false, reason: supportReason.trim() })}>
                  Deny
                </Button>
              </Stack>
            ))}
          </Stack>
        )}
      </SectionCard>

      <SectionCard border={border} headerBg={headerBg} bgcolor={isDark ? '#121212' : '#fff'} title="Recent configuration history" icon={<History size={16} />}>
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
