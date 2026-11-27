import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Chip, CircularProgress, FormControlLabel, Checkbox,
  Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { ShieldCheck } from 'lucide-react'
import {
  archiveQrConfig, createQrConfig, idcardPlatformKeys, listQrConfigs,
  platformErrorMessage, publishQrConfig,
} from '../api/idcardPlatformApi'
import {
  emptyQrConfigForm, QR_EXPOSED_FIELDS, validateQrConfigForm,
} from '../utils/governanceForm'
import type { QrConfigFormValues } from '../types'

export default function IdCardPlatformQr() {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<QrConfigFormValues>(emptyQrConfigForm)
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const configs = useQuery({ queryKey: idcardPlatformKeys.qrConfigs, queryFn: listQrConfigs })
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.qrConfigs })

  const create = useMutation({
    mutationFn: async () => {
      const error = validateQrConfigForm(form)
      if (error) throw new Error(error)
      return createQrConfig(form)
    },
    onSuccess: () => { setFeedback({ text: 'QR draft created. Publish it to make it active.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })
  const publish = useMutation({
    mutationFn: publishQrConfig,
    onSuccess: () => { setFeedback({ text: 'QR version published. Older tokens expire naturally.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })
  const archive = useMutation({
    mutationFn: archiveQrConfig,
    onSuccess: () => { setFeedback({ text: 'QR configuration archived.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>QR standards</Typography>
        <Typography variant="body2" color="text.secondary">
          Signed tokens with independent expiry; verification resolves live card status instantly. No public verification page.
        </Typography>
      </Box>
      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Card sx={{ p: 3, boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1} alignItems="center">
            <ShieldCheck size={16} />
            <Typography sx={{ fontWeight: 700 }}>New QR configuration draft</Typography>
          </Stack>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <TextField size="small" label="Config key" value={form.config_key} onChange={(e) => setForm({ ...form, config_key: e.target.value })} />
            <TextField size="small" label="Expiry (seconds)" type="number" value={form.expiry_seconds} onChange={(e) => setForm({ ...form, expiry_seconds: Number(e.target.value) })} />
          </Box>
          <TextField size="small" label="Verification URL (optional)" value={form.verification_url} onChange={(e) => setForm({ ...form, verification_url: e.target.value })} />
          <Box>
            <Typography variant="caption" color="text.secondary">Exposed fields (platform limit)</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {QR_EXPOSED_FIELDS.map((field) => (
                <FormControlLabel
                  key={field}
                  control={
                    <Checkbox
                      size="small"
                      checked={form.exposed_fields.includes(field)}
                      onChange={() => setForm({
                        ...form,
                        exposed_fields: form.exposed_fields.includes(field)
                          ? form.exposed_fields.filter((item) => item !== field)
                          : [...form.exposed_fields, field],
                      })}
                    />
                  }
                  label={<Typography variant="caption">{field}</Typography>}
                />
              ))}
            </Box>
          </Box>
          <Button variant="contained" disabled={create.isPending} onClick={() => create.mutate()} sx={{ textTransform: 'none', alignSelf: 'flex-start' }}>
            Create draft
          </Button>
        </Stack>
      </Card>

      <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, overflow: 'hidden' }}>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Config</TableCell><TableCell>Version</TableCell><TableCell>Expiry</TableCell>
                <TableCell>Status</TableCell><TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {configs.isLoading ? (
                <TableRow><TableCell colSpan={5}><CircularProgress size={18} /></TableCell></TableRow>
              ) : configs.error ? (
                <TableRow><TableCell colSpan={5}><Alert severity="error">{platformErrorMessage(configs.error)}</Alert></TableCell></TableRow>
              ) : (configs.data ?? []).map((config) => (
                <TableRow key={config.id}>
                  <TableCell>{config.config_key}</TableCell>
                  <TableCell>v{config.version}</TableCell>
                  <TableCell>{String(config.config.expiry_seconds ?? '-')}s</TableCell>
                  <TableCell><Chip size="small" label={config.status} /></TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                      <Button size="small" disabled={config.status !== 'DRAFT' || publish.isPending} onClick={() => publish.mutate(config.id)}>Publish</Button>
                      <Button size="small" color="error" disabled={config.status === 'ARCHIVED' || archive.isPending} onClick={() => archive.mutate(config.id)}>Archive</Button>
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
