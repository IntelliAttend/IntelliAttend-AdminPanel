/**
 * OnboardingLinkDialog — mints a shareable public onboarding link for one
 * employee and lets the admin copy/open it. The employee completes the
 * 5-step public wizard (Personal, Professional, Emergency, Skills, Review)
 * on their own device after OTP verification. Salary and attendance are
 * managed separately in the employee profile and are intentionally not
 * part of onboarding.
 */
import { useEffect, useRef, useState } from 'react'
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material'
import { Check, Copy, ExternalLink, MessageCircle } from 'lucide-react'
import { useCreateOnboardingLink, type Employee } from '../api'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { onboardingDeliveryNotice } from '../workflow'

export default function OnboardingLinkDialog({ employee, onClose }: { employee: Employee | null; onClose: () => void }) {
  const createLink = useCreateOnboardingLink()
  const [url, setUrl] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ severity: 'success' | 'warning'; text: string } | null>(null)
  const [whatsappOpenUrl, setWhatsappOpenUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const generatedFor = useRef<string | null>(null)

  useEffect(() => {
    if (!employee) return
    if (generatedFor.current === employee.id) return
    generatedFor.current = employee.id
    setUrl(null)
    setNotice(null)
    setWhatsappOpenUrl(null)
    setError(null)
    setCopied(false)
    createLink.mutateAsync(employee.id).then(
      (r) => {
        setUrl(r.onboarding_url)
        setNotice(onboardingDeliveryNotice(r.whatsapp_status, r.whatsapp_masked_phone))
        setWhatsappOpenUrl(r.whatsapp_open_url ?? null)
      },
      (e) => setError(apiErrorDetail(e, 'Could not create the onboarding link')),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employee?.id])

  const copyUrl = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Dialog open={Boolean(employee)} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Onboarding link{employee ? ` — ${employee.display_name}` : ''}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          The link is automatically sent to the employee's verified WhatsApp number when WhatsApp is configured.
          You can also share it manually (WhatsApp, email, print, or in person). On the page they verify
          their mobile number with a one-time code, then complete Personal, Professional, Emergency, Skills and
          Review steps. The link works once and expires in 7 days.
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {!url && !error && (
          <Stack direction="row" spacing={1.5} alignItems="center">
            <CircularProgress size={18} />
            <Typography variant="body2" color="text.secondary">Creating link…</Typography>
          </Stack>
        )}
        {url && (
          <Stack spacing={1.5}>
            <TextField label="Onboarding link" fullWidth multiline value={url} InputProps={{ readOnly: true }} helperText="Single-use · expires in 7 days · employee verifies mobile by OTP on the page" />
            {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        {url && (
          <>
            {whatsappOpenUrl && (
              <Button variant="outlined" color="success" startIcon={<MessageCircle size={16} />} href={whatsappOpenUrl} target="_blank" rel="noreferrer">
                Open in WhatsApp
              </Button>
            )}
            <Button variant="outlined" startIcon={copied ? <Check size={16} /> : <Copy size={16} />} onClick={() => void copyUrl()}>
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            <Button variant="contained" startIcon={<ExternalLink size={16} />} href={url} target="_blank" rel="noreferrer">
              Open link
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  )
}

export const ONBOARDING_LINK_STATUSES = ['not_invited', 'invited', 'otp_verified', 'rejected']
