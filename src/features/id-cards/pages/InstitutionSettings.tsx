import { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Card, Checkbox, Chip, CircularProgress, FormControlLabel,
  Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import {
  useAccessMatrix, useInstitutionAudit, useInstitutionSettings, useSetAccessCapability,
  useTenantFeatures, useUpdateInstitutionSettings,
} from '../api/hooks'
import { errorMessage } from '../api/types'

const AUDIENCES = ['student_floral', 'student_vehicles', 'student_hero', 'student_professional', 'professional', 'visitor']

export default function InstitutionSettings() {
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
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)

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
    if (error) { setFeedback({ text: error, error: true }); return }
    try {
      await update.mutateAsync({
        id_code_prefix: prefix,
        enabled_audiences: audiences,
        qr_settings: { enabled: qrEnabled, expiry_seconds: expiry },
        reason: reason.trim(),
      })
      setFeedback({ text: 'Institution settings saved and audited.', error: false })
      setReason('')
    } catch (err) {
      setFeedback({ text: errorMessage(err), error: true })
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
      setFeedback({ text: `${capability} ${allowed ? 'granted to' : 'revoked from'} ${persona}.`, error: false })
    } catch (err) {
      setFeedback({ text: errorMessage(err), error: true })
    }
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Institution settings</Typography>
        <Typography variant="body2" color="text.secondary">
          Local settings inherit platform defaults. Platform restrictions cannot be overridden here.
        </Typography>
      </Box>
      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Chip size="small" label={settings.data?.inherited ? 'Inherited platform defaults' : 'Institution override saved'} color={settings.data?.inherited ? 'default' : 'success'} />
        <Chip size="small" label={`QR feature: ${qrFeature?.enabled ? 'available' : 'disabled'}`} />
        <Chip size="small" label={`Max QR expiry: ${maxExpiry}s`} />
      </Stack>

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Stack spacing={2.5}>
          <TextField size="small" label="Card number prefix" value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} sx={{ maxWidth: 220 }} />
          <Box>
            <Typography variant="caption" color="text.secondary">Allowed card audiences (platform-approved subset)</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {AUDIENCES.map((item) => (
                <FormControlLabel
                  key={item}
                  control={<Checkbox size="small" checked={audiences.includes(item)} onChange={() => setAudiences((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])} />}
                  label={<Typography variant="caption">{item}</Typography>}
                />
              ))}
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <FormControlLabel control={<Checkbox checked={qrEnabled} disabled={!qrFeature?.enabled} onChange={(e) => setQrEnabled(e.target.checked)} />} label="QR codes enabled locally" />
            <TextField size="small" type="number" label="QR expiry (seconds)" value={expiry} onChange={(e) => setExpiry(Number(e.target.value))} disabled={!qrEnabled} inputProps={{ max: maxExpiry }} />
          </Box>
          <TextField size="small" label="Reason for change" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button variant="contained" onClick={() => void save()} disabled={update.isPending} sx={{ textTransform: 'none', alignSelf: 'flex-start' }}>
            {update.isPending ? 'Saving…' : 'Save settings'}
          </Button>
        </Stack>
      </Card>

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Stack spacing={2}>
          <Box>
            <Typography sx={{ fontWeight: 700 }}>Access delegation</Typography>
            <Typography variant="body2" color="text.secondary">
              Grant or revoke capabilities for a role in this institution. Changes are audited and take effect on the next request.
            </Typography>
          </Box>
          {accessMatrix.error && <Alert severity="error">{errorMessage(accessMatrix.error)}</Alert>}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              select label="Role / persona" value={persona}
              onChange={(event) => setPersona(event.target.value)}
              SelectProps={{ native: true }} sx={{ minWidth: 200 }}
            >
              {(accessMatrix.data?.personas ?? []).map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </TextField>
            <TextField
              select label="Capability group" value={group}
              onChange={(event) => setGroup(event.target.value)}
              SelectProps={{ native: true }} sx={{ minWidth: 180 }}
            >
              {capabilityGroups.map((item) => <option key={item} value={item}>{item}</option>)}
            </TextField>
            <TextField
              label="Reason for change" value={delegationReason}
              onChange={(event) => setDelegationReason(event.target.value)} fullWidth
            />
          </Stack>
          <Box sx={{ maxHeight: 340, overflowY: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Capability</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Allowed</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visibleCapabilities.map((cap) => (
                  <TableRow key={cap} hover>
                    <TableCell sx={{ fontSize: '0.82rem' }}>{cap}</TableCell>
                    <TableCell align="right">
                      <Switch
                        size="small"
                        checked={Boolean(personaCapabilities[cap])}
                        disabled={setCapability.isPending}
                        onChange={(event) => void toggleCapability(cap, event.target.checked)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <Chip size="small" label={`Template: ${accessMatrix.data?.template ?? '—'}`} />
        </Stack>
      </Card>

      <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 1 }}>Recent configuration history</Typography>
        {audit.data?.length ? audit.data.map((row) => (
          <Typography key={row.id} variant="caption" display="block" color="text.secondary">
            {new Date(row.created_at).toLocaleString()} · {row.action} · {row.reason} · {row.actor_email ?? row.actor_id}
          </Typography>
        )) : <Typography variant="caption" color="text.secondary">No changes recorded yet.</Typography>}
      </Card>
    </Stack>
  )
}
