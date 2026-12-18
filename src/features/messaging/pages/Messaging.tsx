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
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { MessageSquare, PhoneOff, Send } from 'lucide-react'
import ActionSnackbar from '@shared/components/ActionSnackbar'
import { Reveal } from '@shared/components/Reveal'
import { useAddDnd, useCampaignReport, useDndNumbers, useSendSms } from '../hooks/useMessaging'

export default function Messaging() {
  const [dndOpen, setDndOpen] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)
  const [campaignId, setCampaignId] = useState('')
  const [phone, setPhone] = useState('')
  const [reason, setReason] = useState('')
  const [body, setBody] = useState('')
  const [snack, setSnack] = useState<{
    message: string
    severity: 'success' | 'error' | 'info'
  } | null>(null)

  const { data: dnd = [], isLoading } = useDndNumbers()
  const { data: campaign } = useCampaignReport(campaignId.trim() || undefined)
  const addDnd = useAddDnd()
  const sendSms = useSendSms()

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

  const submitSms = async () => {
    if (!phone.trim() || !body.trim()) {
      setSnack({ message: 'A number and a message are required.', severity: 'error' })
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
          Messaging
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Every message is logged, so a campaign can report what actually happened.
        </Typography>
      </Reveal>

      <Reveal delay={80}>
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
        <Reveal delay={100}>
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

      <Reveal delay={140}>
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

      <Dialog aria-labelledby="dialog-title-1" open={dndOpen} onClose={() => setDndOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-1">Add to do-not-disturb</DialogTitle>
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

      <Dialog aria-labelledby="dialog-title-2" open={sendOpen} onClose={() => setSendOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-2">Send a message</DialogTitle>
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
          <Button variant="contained" onClick={submitSms} disabled={sendSms.isPending}>
            Send
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
