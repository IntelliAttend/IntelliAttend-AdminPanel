import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, Stack, TextField, Typography,
} from '@mui/material'
import { ShieldCheck } from 'lucide-react'
import { createQrConfig, idcardPlatformKeys, platformErrorMessage } from '../api/idcardPlatformApi'
import {
  emptyQrConfigForm, QR_EXPOSED_FIELDS, validateQrConfigForm,
} from '../utils/governanceForm'
import { fieldSx, formatExpiry } from './platformStyles'
import type { QrConfigFormValues } from '../types'

const EXPOSED_FIELD_LABELS: Record<string, string> = {
  institution_name: 'Institution name',
  status: 'Card status',
}

/** Create-draft form for a new QR standard version (formerly the QR Standards page). */
export default function QrConfigDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: () => void
}) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<QrConfigFormValues>(emptyQrConfigForm)
  const [formError, setFormError] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: async () => {
      const error = validateQrConfigForm(form)
      if (error) throw new Error(error)
      return createQrConfig(form)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.qrConfigs })
      setFormError(null)
      onCreated()
      onClose()
    },
    onError: (error) => setFormError(platformErrorMessage(error)),
  })

  const submit = () => {
    const error = validateQrConfigForm(form)
    if (error) {
      setFormError(error)
      return
    }
    setFormError(null)
    create.mutate()
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '14px' } }}>
      <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
        <ShieldCheck size={17} color="#0d9488" />
        New QR configuration draft
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {formError && <Alert severity="error" onClose={() => setFormError(null)}>{formError}</Alert>}
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'minmax(0,1fr) minmax(0,1fr)' } }}>
            <TextField
              size="small" label="Config key" value={form.config_key}
              onChange={(e) => setForm({ ...form, config_key: e.target.value })}
              sx={fieldSx} InputLabelProps={{ shrink: true }} fullWidth
              helperText="DEFAULT is the active standard."
            />
            <TextField
              size="small" label="Expiry (seconds)" type="number" value={form.expiry_seconds}
              onChange={(e) => setForm({ ...form, expiry_seconds: Number(e.target.value) })}
              sx={fieldSx} InputLabelProps={{ shrink: true }} fullWidth
              helperText={`Currently ${formatExpiry(form.expiry_seconds)} — allowed 30s to 24 hr.`}
            />
          </Box>
          <TextField
            size="small" label="Verification URL (optional)" value={form.verification_url}
            onChange={(e) => setForm({ ...form, verification_url: e.target.value })}
            sx={fieldSx} InputLabelProps={{ shrink: true }} fullWidth
          />
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
              Exposed fields (platform limit)
            </Typography>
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
                  label={<Typography variant="body2" sx={{ fontSize: '0.82rem' }}>{EXPOSED_FIELD_LABELS[field] ?? field}</Typography>}
                />
              ))}
            </Box>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} sx={{ textTransform: 'none' }}>Cancel</Button>
        <Button variant="contained" disabled={create.isPending} onClick={submit} sx={{ textTransform: 'none', borderRadius: '10px', px: 2.5 }}>
          {create.isPending ? 'Creating…' : 'Create draft'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
