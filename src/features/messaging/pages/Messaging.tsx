/**
 * Messaging - channels, the DND list and the delivery log.
 *
 * The campaign report is the reason this screen exists: "812 sent, 3 failed,
 * 12 skipped as DND" is only possible because every attempt is a row.
 */

import { useState } from 'react'
import {
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { MessageCircle, MessageSquare, PhoneOff, Send } from 'lucide-react'
import ActionSnackbar from '@shared/components/ActionSnackbar'
import { Reveal } from '@shared/components/Reveal'
import {
  useAddDnd,
  useCampaignReport,
  useChannels,
  useCommunicationStatus,
  useDndNumbers,
  useSendEmail,
  useSendSms,
  useSendWhatsapp,
  useSetChannel,
  useWhatsappStatus,
  useWhatsappTemplates,
} from '../hooks/useMessaging'

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  email: 'Email',
  app: 'App push',
}

export default function Messaging() {
  const [dndOpen, setDndOpen] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)
  const [campaignId, setCampaignId] = useState('')
  const [sendChannel, setSendChannel] = useState<'sms' | 'whatsapp' | 'email'>('sms')
  const [fallbackSms, setFallbackSms] = useState(false)
  const [subject, setSubject] = useState('')
  const [phone, setPhone] = useState('')
  const [reason, setReason] = useState('')
  const [body, setBody] = useState('')
  const [snack, setSnack] = useState<{
    message: string
    severity: 'success' | 'error' | 'info'
  } | null>(null)

  const { data: dnd = [], isLoading } = useDndNumbers()
  const { data: campaign } = useCampaignReport(campaignId.trim() || undefined)
  const { data: channels = [] } = useChannels()
  const { data: whatsappStatus } = useWhatsappStatus()
  const { data: whatsappTemplates = [] } = useWhatsappTemplates()
  const { data: commStatus } = useCommunicationStatus()
  const addDnd = useAddDnd()
  const sendSms = useSendSms()
  const sendWhatsapp = useSendWhatsapp()
  const sendEmail = useSendEmail()

  const channelBlocked = (name: string): boolean => {
    const c = commStatus?.channels?.[name]
    if (!c) return false
    return !c.enabled || (c.limit != null && c.used_this_month >= c.limit)
  }

  const refusalMessage = (e: unknown, fallback: string): string => {
    const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data
      ?.detail
    if (typeof detail === 'string') return detail
    const msg = (detail as { message?: unknown } | undefined)?.message
    return typeof msg === 'string' ? msg : fallback
  }
  const setChannel = useSetChannel()

  const channelEvents = [...new Set(channels.map((c) => c.event))]
  const channelEnabled = (event: string, channel: string) =>
    channels.some((c) => c.event === event && c.channel === channel && c.is_enabled)
  const toggleChannel = (event: string, channel: string, enabled: boolean) =>
    run(
      () => setChannel.mutateAsync({ event, channel, is_enabled: enabled }),
      `${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} ${enabled ? 'on' : 'off'} for ${event}.`,
    )

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      setSnack({ message: ok, severity: 'success' })
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'That was refused.'
      setSnack({ message: msg, severity: 'error' })
    }
  }

  const submitDnd = async () => {
    if (!phone.trim()) {
      setSnack({ message: 'A phone number is required.', severity: 'error' })
      return
    }
    await run(
      () => addDnd.mutateAsync({ phone: phone.trim(), reason: reason.trim() || null }),
      'Added to the do-not-disturb list.',
    )
    setDndOpen(false)
    setPhone('')
    setReason('')
  }

  const submitSend = async () => {
    if (!phone.trim() || !body.trim()) {
      setSnack({ message: 'A number and a message are required.', severity: 'error' })
      return
    }
    if (sendChannel === 'whatsapp') {
      try {
        const result = await sendWhatsapp.mutateAsync({
          phone: phone.trim(),
          body: body.trim(),
          fallback_to_sms: fallbackSms,
        })
        const messages: Record<string, { text: string; severity: 'success' | 'error' | 'info' }> = {
          sent: { text: 'WhatsApp message sent.', severity: 'success' },
          skipped_dnd: {
            text: 'Skipped: that number is on the do-not-disturb list.',
            severity: 'info',
          },
          disabled: {
            text: 'WhatsApp is disabled on the server (OpenWA gateway is off).',
            severity: 'error',
          },
          failed: {
            text: 'The WhatsApp gateway could not send. Check the WhatsApp status above.',
            severity: 'error',
          },
        }
        const m =
          result.status === 'sent' && result.channel === 'sms'
            ? { text: 'WhatsApp unavailable — sent by SMS instead.', severity: 'info' as const }
            : messages[result.status] ?? { text: `Message ${result.status}.`, severity: 'success' as const }
        setSnack({ message: m.text, severity: m.severity })
        setSendOpen(false)
        setBody('')
      } catch (e: unknown) {
        setSnack({ message: refusalMessage(e, 'That was refused.'), severity: 'error' })
      }
      return
    }
    if (sendChannel === 'email') {
      if (!subject.trim()) {
        setSnack({ message: 'An email subject is required.', severity: 'error' })
        return
      }
      try {
        const result = await sendEmail.mutateAsync({
          recipient: phone.trim(),
          subject: subject.trim(),
          body: body.trim(),
          campaign_id: campaignId.trim() || null,
        })
        setSnack({
          message: `Email ${result.status}.`,
          severity: result.status === 'sent' ? 'success' : 'error',
        })
        setSendOpen(false)
        setBody('')
        setSubject('')
      } catch (e: unknown) {
        setSnack({ message: refusalMessage(e, 'That was refused.'), severity: 'error' })
      }
      return
    }
    const result = await sendSms.mutateAsync({
      phone: phone.trim(),
      body: body.trim(),
      campaign_id: campaignId.trim() || null,
    })
    setSnack({
      message:
        result.status === 'skipped_dnd'
          ? 'Skipped: that number is on the do-not-disturb list.'
          : `Message ${result.status}.`,
      severity: result.status === 'skipped_dnd' ? 'info' : 'success',
    })
    setSendOpen(false)
    setBody('')
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1100, mx: 'auto' }}>
      <Reveal>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>
          Communication
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          WhatsApp, SMS, email and app push from one place, within the allowance your
          platform administrator set. Every attempt is logged, so a campaign can report
          what actually happened.
        </Typography>
      </Reveal>

      <Reveal delay={0.08}>
        <Stack direction="row" spacing={2} sx={{ mb: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button variant="outlined" startIcon={<PhoneOff size={16} />} onClick={() => setDndOpen(true)}>
            Add to do-not-disturb
          </Button>
          <Button variant="contained" startIcon={<Send size={16} />} onClick={() => setSendOpen(true)}>
            Send a message
          </Button>
          <TextField
            label="Campaign id"
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            size="small"
            helperText="Then the report below fills in."
          />
        </Stack>
      </Reveal>

      {campaign && (
        <Reveal delay={0.1}>
          <Card sx={{ mb: 3, p: 2 }}>
            <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
              <MessageSquare size={18} color="#0d9488" />
              <Typography variant="subtitle1" fontWeight={700}>
                Campaign {campaign.campaign_id}
              </Typography>
            </Stack>
            <Stack direction="row" spacing={1} flexWrap="wrap">
              <Chip size="small" label={`${campaign.total} total`} />
              <Chip size="small" color="success" label={`${campaign.sent} sent`} />
              <Chip size="small" color="error" label={`${campaign.failed} failed`} />
              <Chip size="small" color="warning" label={`${campaign.skipped_dnd} skipped as DND`} />
            </Stack>
          </Card>
        </Reveal>
      )}

      <Reveal delay={0.12}>
        <Card sx={{ mb: 3, p: 2 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
            <MessageCircle size={18} color="#25a244" />
            <Typography variant="subtitle1" fontWeight={700}>
              WhatsApp
            </Typography>
            {whatsappStatus && (
              <Chip
                size="small"
                color={whatsappStatus.enabled ? 'success' : 'default'}
                label={whatsappStatus.enabled ? 'Gateway on' : 'Gateway off'}
              />
            )}
            {whatsappStatus?.sender_number_match === false && (
              <Chip
                size="small"
                color="error"
                label="Sender number mismatch — re-pair the correct SIM"
              />
            )}
          </Stack>
          {whatsappStatus ? (
            <Stack spacing={0.5}>
              <Typography variant="body2" color="text.secondary">
                {whatsappStatus.message ?? (whatsappStatus.enabled ? 'OpenWA connected.' : 'WhatsApp integration is disabled.')}
              </Typography>
              {whatsappStatus.enabled && (
                <Typography variant="caption" color="text.secondary">
                  Session: {whatsappStatus.session_status ?? 'unknown'}
                  {whatsappStatus.connected_number
                    ? ` · Connected number: ${whatsappStatus.connected_number}`
                    : ''}
                  {whatsappStatus.expected_sender
                    ? ` · Expected sender: ${whatsappStatus.expected_sender}`
                    : ''}
                </Typography>
              )}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Checking WhatsApp status…
            </Typography>
          )}
        </Card>
      </Reveal>

      <Reveal delay={0.12}>
        <Card sx={{ mb: 3 }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Platform allowance
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Channels and monthly quotas set by your platform administrator. Sends stop
              when a quota is used up. SMS currently uses the logged gateway (recorded,
              not delivered) until a provider is connected.
            </Typography>
          </Box>
          {commStatus ? (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Channel</TableCell>
                    <TableCell align="center">State</TableCell>
                    <TableCell>Used this month</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {Object.entries(commStatus.channels).map(([name, c]) => (
                    <TableRow key={name}>
                      <TableCell>{CHANNEL_LABELS[name] ?? name}</TableCell>
                      <TableCell align="center">
                        <Chip
                          size="small"
                          color={!c.enabled ? 'error' : channelBlocked(name) ? 'warning' : 'success'}
                          label={!c.enabled ? 'Off (platform)' : channelBlocked(name) ? 'Quota used up' : 'On'}
                        />
                      </TableCell>
                      <TableCell>
                        {c.quota_resource
                          ? `${c.used_this_month} / ${c.limit ?? 'unlimited'}`
                          : 'not metered'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 2 }}>
              Checking channel allowance…
            </Typography>
          )}
        </Card>
      </Reveal>

      <Reveal delay={0.13}>
        <Card sx={{ mb: 3 }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              WhatsApp templates
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Pre-built messages by Meta category. Draft = pending Meta approval; sent as
              rendered text via the gateway for now.
            </Typography>
          </Box>
          {whatsappTemplates.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 2 }}>
              No templates available.
            </Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Template</TableCell>
                    <TableCell align="center">Category</TableCell>
                    <TableCell>Variables</TableCell>
                    <TableCell align="center">Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {whatsappTemplates.map((t) => (
                    <TableRow key={t.key}>
                      <TableCell>{t.name}</TableCell>
                      <TableCell align="center">
                        <Chip
                          size="small"
                          color={t.category === 'authentication' ? 'warning' : 'info'}
                          label={t.category}
                        />
                      </TableCell>
                      <TableCell>{t.variables.join(', ')}</TableCell>
                      <TableCell align="center">
                        <Chip size="small" variant="outlined" label={t.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Card>
      </Reveal>

      <Reveal delay={0.14}>
        <Card sx={{ mb: 3 }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Channels by event
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Which channels deliver each event. Sending a one-off message below always works.
            </Typography>
          </Box>
          {channelEvents.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 2 }}>
              No event channels configured yet.
            </Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Event</TableCell>
                    <TableCell align="center">SMS</TableCell>
                    <TableCell align="center">WhatsApp</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {channelEvents.map((event) => (
                    <TableRow key={event}>
                      <TableCell>{event}</TableCell>
                      <TableCell align="center">
                        <Switch
                          size="small"
                          aria-label={`SMS for ${event}`}
                          checked={channelEnabled(event, 'sms')}
                          onChange={(e) => void toggleChannel(event, 'sms', e.target.checked)}
                          disabled={setChannel.isPending}
                        />
                      </TableCell>
                      <TableCell align="center">
                        <Switch
                          size="small"
                          aria-label={`WhatsApp for ${event}`}
                          checked={channelEnabled(event, 'whatsapp')}
                          onChange={(e) => void toggleChannel(event, 'whatsapp', e.target.checked)}
                          disabled={setChannel.isPending}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Card>
      </Reveal>

      <Reveal delay={0.14}>
        <Card>
          <Box sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Do-not-disturb list
            </Typography>
            <Typography variant="caption" color="text.secondary">
              A number on this list is skipped, not failed.
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Number</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell>
                      <CircularProgress size={20} />
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && dnd.length === 0 && (
                  <TableRow>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                        Nobody has opted out.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {dnd.map((d) => (
                  <TableRow key={d.phone}>
                    <TableCell>{d.phone}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      <Dialog open={dndOpen} onClose={() => setDndOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Add to do-not-disturb</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              size="small"
              required
            />
            <TextField
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              size="small"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDndOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitDnd} disabled={addDnd.isPending}>
            Add
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={sendOpen} onClose={() => setSendOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Send a message</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <ToggleButtonGroup
              exclusive
              size="small"
              aria-label="Message channel"
              value={sendChannel}
              onChange={(_, value: 'sms' | 'whatsapp' | 'email' | null) => {
                if (value) setSendChannel(value)
              }}
            >
              <ToggleButton value="sms" aria-label="Send via SMS" disabled={channelBlocked('sms')}>
                SMS
              </ToggleButton>
              <ToggleButton
                value="whatsapp"
                aria-label="Send via WhatsApp"
                disabled={channelBlocked('whatsapp')}
              >
                WhatsApp
              </ToggleButton>
              <ToggleButton
                value="email"
                aria-label="Send via email"
                disabled={channelBlocked('email')}
              >
                Email
              </ToggleButton>
            </ToggleButtonGroup>
            {sendChannel === 'whatsapp' && (
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={fallbackSms}
                    onChange={(e) => setFallbackSms(e.target.checked)}
                    aria-label="Fall back to SMS if WhatsApp fails"
                  />
                }
                label="Fall back to SMS if WhatsApp fails"
              />
            )}
            <TextField
              label={sendChannel === 'email' ? 'Email address' : 'Phone number'}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              size="small"
              required
            />
            {sendChannel === 'email' && (
              <TextField
                label="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                size="small"
                required
              />
            )}
            <TextField
              label="Message"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              size="small"
              multiline
              minRows={3}
              required
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSendOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={submitSend}
            disabled={sendSms.isPending || sendWhatsapp.isPending || sendEmail.isPending}
          >
            Send
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
