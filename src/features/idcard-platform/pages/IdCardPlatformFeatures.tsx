import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, alpha, Box, Button, Card, Chip, CircularProgress, Stack, Switch, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography, useTheme,
} from '@mui/material'
import { Plus, RotateCcw, ShieldCheck } from 'lucide-react'
import {
  archiveQrConfig, idcardPlatformKeys, listFeatures, listInstitutionFeatures, listQrConfigs,
  platformErrorMessage, publishQrConfig, setInstitutionFeature, setPlatformFeature, unarchiveQrConfig,
} from '../api/idcardPlatformApi'
import { fieldSx, formatExpiry, platformCardSx } from '../components/platformStyles'
import { StatusChip } from '../components/platformUi'
import QrConfigDialog from '../components/QrConfigDialog'
import { errorCode } from '../../id-cards/api/types'

export default function IdCardPlatformFeatures() {
  const theme = useTheme()
  const queryClient = useQueryClient()
  const [institutionId, setInstitutionId] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), 6000)
    return () => window.clearTimeout(timer)
  }, [feedback])
  const features = useQuery({ queryKey: idcardPlatformKeys.features, queryFn: listFeatures })
  const institutionFeatures = useQuery({
    queryKey: [...idcardPlatformKeys.institutionFeatures, institutionId],
    queryFn: () => listInstitutionFeatures(institutionId),
    enabled: institutionId.trim().length > 0,
  })

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.all })
  const platformMutation = useMutation({
    mutationFn: ({ code, enabled }: { code: string; enabled: boolean }) => setPlatformFeature(code, enabled),
    onSuccess: () => { setFeedback({ text: 'Platform availability updated.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })
  const institutionMutation = useMutation({
    mutationFn: ({ code, enabled }: { code: string; enabled: boolean }) =>
      setInstitutionFeature(institutionId, code, enabled),
    onSuccess: () => { setFeedback({ text: 'Institution availability updated.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })

  const trimmedInstitutionId = institutionId.trim()
  const institutionNotFound = trimmedInstitutionId.length > 0
    && errorCode(institutionFeatures.error) === 'INSTITUTION_NOT_FOUND'

  // ── QR standard (folded in from the former QR Standards page) ──────────
  const [qrDialogOpen, setQrDialogOpen] = useState(false)
  const qrConfigs = useQuery({ queryKey: idcardPlatformKeys.qrConfigs, queryFn: listQrConfigs })
  const qrInvalidate = () => void queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.qrConfigs })
  const qrPublish = useMutation({
    mutationFn: publishQrConfig,
    onSuccess: () => { setFeedback({ text: 'QR version published. Older tokens expire naturally.', error: false }); qrInvalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })
  const qrArchive = useMutation({
    mutationFn: archiveQrConfig,
    onSuccess: () => { setFeedback({ text: 'QR configuration archived. Use Restore to bring it back.', error: false }); qrInvalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })
  const qrRestore = useMutation({
    mutationFn: unarchiveQrConfig,
    onSuccess: () => { setFeedback({ text: 'QR configuration restored.', error: false }); qrInvalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })
  const activeQr = [...(qrConfigs.data ?? [])]
    .filter((config) => config.config_key === 'DEFAULT' && config.status === 'PUBLISHED')
    .sort((a, b) => b.version - a.version)[0]

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Platform features</Typography>
        <Typography variant="body2" color="text.secondary">
          Super Admin controls availability. RFID and QR are independent features; institutions configure local use.
        </Typography>
      </Box>
      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Card sx={{ ...platformCardSx, p: 2.5 }}>
        <TextField
          size="small"
          label="Institution ID"
          placeholder="e.g. mrcet"
          value={institutionId}
          onChange={(e) => setInstitutionId(e.target.value)}
          error={institutionNotFound}
          helperText={institutionNotFound
            ? `Institution “${trimmedInstitutionId}” not found. Check the ID and try again.`
            : 'Enter an institution ID to enable the Institution toggles.'}
          sx={{ ...fieldSx, minWidth: 260 }}
        />
      </Card>

      <Card sx={{ ...platformCardSx, overflow: 'hidden' }}>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 640 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: theme.palette.mode === 'dark' ? '#1c1c1e' : '#f8fafc' }}>
                <TableCell sx={{ fontWeight: 700 }}>Feature</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Category</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Platform</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Institution</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {features.isLoading ? (
                <TableRow><TableCell colSpan={4}><CircularProgress size={18} /></TableCell></TableRow>
              ) : features.error ? (
                <TableRow><TableCell colSpan={4}><Alert severity="error">{platformErrorMessage(features.error)}</Alert></TableCell></TableRow>
              ) : (features.data ?? []).map((feature) => {
                const institution = (institutionFeatures.data ?? []).find((item) => item.code === feature.code)
                return (
                  <TableRow key={feature.code} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{feature.name}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>{feature.code}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small" label={feature.category}
                        sx={{
                          borderRadius: 1.5, height: 24, fontSize: '0.7rem', fontWeight: 600,
                          color: '#0f766e', bgcolor: alpha('#0d9488', 0.1),
                          border: '1px solid', borderColor: alpha('#0d9488', 0.25),
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Switch
                          size="small"
                          checked={feature.enabled}
                          onChange={(e) => platformMutation.mutate({ code: feature.code, enabled: e.target.checked })}
                          inputProps={{ 'aria-label': `Platform ${feature.name}` }}
                        />
                        <Typography variant="caption" color={feature.enabled ? 'success.main' : 'text.secondary'} sx={{ fontWeight: 600 }}>
                          {feature.enabled ? 'Enabled' : 'Disabled'}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell align="right">
                      {trimmedInstitutionId && !institutionFeatures.isError ? (
                        institutionFeatures.isLoading ? (
                          <CircularProgress size={16} />
                        ) : (
                        <Stack direction="row" spacing={1} alignItems="center" justifyContent="flex-end">
                          <Typography variant="caption" color={institution?.enabled ? 'success.main' : 'text.secondary'} sx={{ fontWeight: 600 }}>
                            {institution?.enabled ? 'Enabled' : 'Disabled'}
                          </Typography>
                          <Switch
                            size="small"
                            checked={Boolean(institution?.enabled && feature.enabled)}
                            disabled={!feature.configurable || !feature.enabled}
                            onChange={(e) => institutionMutation.mutate({ code: feature.code, enabled: e.target.checked })}
                            inputProps={{ 'aria-label': `Institution ${feature.name}` }}
                          />
                        </Stack>
                        )
                      ) : <Typography variant="caption" color="text.secondary" title={institutionNotFound ? 'Institution not found' : undefined}>—</Typography>}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Box>
      </Card>
      <Card sx={{ ...platformCardSx, overflow: 'hidden' }}>
        <Stack
          direction="row" spacing={1} alignItems="center" justifyContent="space-between"
          sx={{ px: 2.5, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <ShieldCheck size={16} color="#0d9488" />
            <Box>
              <Typography sx={{ fontWeight: 700 }}>QR standard</Typography>
              <Typography variant="caption" color="text.secondary">
                {qrConfigs.isLoading
                  ? 'Loading QR configurations…'
                  : activeQr
                    ? `Active: DEFAULT v${activeQr.version} · ${formatExpiry(activeQr.config.expiry_seconds)} · Published`
                    : 'No published DEFAULT standard yet — create and publish a draft.'}
              </Typography>
            </Box>
          </Stack>
          <Button
            size="small" variant="contained" startIcon={<Plus size={14} />}
            onClick={() => setQrDialogOpen(true)}
            sx={{ textTransform: 'none', borderRadius: '10px', px: 2, whiteSpace: 'nowrap' }}
          >
            New version
          </Button>
        </Stack>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 620 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: theme.palette.mode === 'dark' ? '#1c1c1e' : '#f8fafc' }}>
                <TableCell sx={{ fontWeight: 700 }}>Config</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Version</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Expiry</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {qrConfigs.isLoading ? (
                <TableRow><TableCell colSpan={5} align="center" sx={{ py: 3 }}><CircularProgress size={18} /></TableCell></TableRow>
              ) : qrConfigs.error ? (
                <TableRow><TableCell colSpan={5}><Alert severity="error">{platformErrorMessage(qrConfigs.error)}</Alert></TableCell></TableRow>
              ) : (qrConfigs.data ?? []).length === 0 ? (
                <TableRow><TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>No QR configurations yet.</TableCell></TableRow>
              ) : (qrConfigs.data ?? []).map((config) => (
                <TableRow key={config.id} hover>
                  <TableCell sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.82rem' }}>{config.config_key}</TableCell>
                  <TableCell>v{config.version}</TableCell>
                  <TableCell>{formatExpiry(config.config.expiry_seconds)}</TableCell>
                  <TableCell><StatusChip status={config.status} /></TableCell>
                  <TableCell align="right">
                    {config.status === 'ARCHIVED' ? (
                      <Button size="small" variant="contained" startIcon={<RotateCcw size={13} />} disabled={qrRestore.isPending} onClick={() => qrRestore.mutate(config.id)} sx={{ textTransform: 'none', borderRadius: '10px' }}>Restore</Button>
                    ) : config.status === 'PUBLISHED' && config.config_key === 'DEFAULT' ? (
                      <Typography variant="caption" color="text.secondary" title="The active DEFAULT standard cannot be archived or re-published. Create a new draft to change it.">Active standard</Typography>
                    ) : config.status === 'PUBLISHED' ? (
                      <Button size="small" color="error" disabled={qrArchive.isPending} onClick={() => qrArchive.mutate(config.id)} sx={{ textTransform: 'none' }}>Archive</Button>
                    ) : (
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Button size="small" disabled={qrPublish.isPending} onClick={() => qrPublish.mutate(config.id)} sx={{ textTransform: 'none' }}>Publish</Button>
                        <Button size="small" color="error" disabled={qrArchive.isPending} onClick={() => qrArchive.mutate(config.id)} sx={{ textTransform: 'none' }}>Archive</Button>
                      </Stack>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Card>

      <QrConfigDialog
        open={qrDialogOpen}
        onClose={() => setQrDialogOpen(false)}
        onCreated={() => setFeedback({ text: 'QR draft created. Publish it to make it active.', error: false })}
      />

      <Button onClick={() => invalidate()} size="small" sx={{ textTransform: 'none', alignSelf: 'flex-start' }}>Refresh</Button>
    </Stack>
  )
}
