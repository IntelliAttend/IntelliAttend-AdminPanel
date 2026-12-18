/**
 * Integrations - webhooks and API keys.
 *
 * The raw API key is shown once, at creation, and never again - the server
 * stores a hash. The same is true of a webhook's signing secret, so both
 * are surfaced in a dialog that says so plainly.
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
import { KeyRound, Webhook } from 'lucide-react'
import ActionSnackbar from '@shared/components/ActionSnackbar'
import { Reveal } from '@shared/components/Reveal'
import {
  useApiKeys,
  useCreateApiKey,
  useRegisterWebhook,
  useRevokeApiKey,
  useWebhooks,
} from '../hooks/useIntegrations'

export default function Integrations() {
  const [webhookOpen, setWebhookOpen] = useState(false)
  const [keyOpen, setKeyOpen] = useState(false)
  const [webhookForm, setWebhookForm] = useState({ name: '', url: '', events: '' })
  const [keyForm, setKeyForm] = useState({ name: '', scopes: 'reports:read' })
  const [revealed, setRevealed] = useState<{ label: string; value: string } | null>(null)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const { data: webhooks = [], isLoading: webhooksLoading } = useWebhooks()
  const { data: apiKeys = [], isLoading: keysLoading } = useApiKeys()
  const registerWebhook = useRegisterWebhook()
  const createApiKey = useCreateApiKey()
  const revokeApiKey = useRevokeApiKey()

  const submitWebhook = async () => {
    if (!webhookForm.name.trim() || !webhookForm.url.trim()) {
      setSnack({ message: 'A name and a URL are required.', severity: 'error' })
      return
    }
    try {
      const result = await registerWebhook.mutateAsync({
        name: webhookForm.name.trim(),
        url: webhookForm.url.trim(),
        events: webhookForm.events
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      })
      setRevealed({
        label: 'Signing secret - copy it now, it is not shown again',
        value: result.secret,
      })
      setWebhookOpen(false)
      setWebhookForm({ name: '', url: '', events: '' })
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Could not register the endpoint.'
      setSnack({ message: msg, severity: 'error' })
    }
  }

  const submitKey = async () => {
    if (!keyForm.name.trim()) {
      setSnack({ message: 'A name is required.', severity: 'error' })
      return
    }
    try {
      const result = await createApiKey.mutateAsync({
        name: keyForm.name.trim(),
        scopes: keyForm.scopes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      })
      setRevealed({ label: 'API key - copy it now, it is not shown again', value: result.key })
      setKeyOpen(false)
      setKeyForm({ name: '', scopes: 'reports:read' })
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Could not create the key.'
      setSnack({ message: msg, severity: 'error' })
    }
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1100, mx: 'auto' }}>
      <Reveal>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>
          Integrations
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Let other systems subscribe to what happens here, and let them read it safely.
        </Typography>
      </Reveal>

      <Reveal delay={80}>
        <Stack direction="row" spacing={2} sx={{ mb: 3 }}>
          <Button variant="outlined" startIcon={<Webhook size={16} />} onClick={() => setWebhookOpen(true)}>
            Register a webhook
          </Button>
          <Button variant="contained" startIcon={<KeyRound size={16} />} onClick={() => setKeyOpen(true)}>
            Mint an API key
          </Button>
        </Stack>
      </Reveal>

      <Reveal delay={120}>
        <Card sx={{ mb: 3 }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Webhooks
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Deliveries are signed with the endpoint&apos;s secret and every attempt is logged.
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>URL</TableCell>
                  <TableCell>Events</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {webhooksLoading && (
                  <TableRow>
                    <TableCell colSpan={3}>
                      <CircularProgress size={20} />
                    </TableCell>
                  </TableRow>
                )}
                {!webhooksLoading && webhooks.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                        No webhook registered.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {webhooks.map((w) => (
                  <TableRow key={w.id} hover>
                    <TableCell>{w.name}</TableCell>
                    <TableCell>
                      <Typography variant="body2" fontFamily="monospace">
                        {w.url}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap">
                        {w.events.length === 0 && (
                          <Typography variant="caption" color="text.secondary">
                            everything
                          </Typography>
                        )}
                        {w.events.map((e) => (
                          <Chip key={e} size="small" variant="outlined" label={e} />
                        ))}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      <Reveal delay={160}>
        <Card>
          <Box sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              API keys
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Named, scoped, expirable and revocable. The key itself is stored hashed.
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Prefix</TableCell>
                  <TableCell>Scopes</TableCell>
                  <TableCell align="right">Uses</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {keysLoading && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <CircularProgress size={20} />
                    </TableCell>
                  </TableRow>
                )}
                {!keysLoading && apiKeys.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                        No API key yet.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {apiKeys.map((k) => (
                  <TableRow key={k.id} hover>
                    <TableCell>{k.name}</TableCell>
                    <TableCell>
                      <Typography variant="body2" fontFamily="monospace">
                        {k.key_prefix}…
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap">
                        {k.scopes.length === 0 && (
                          <Typography variant="caption" color="text.secondary">
                            none
                          </Typography>
                        )}
                        {k.scopes.map((s) => (
                          <Chip key={s} size="small" variant="outlined" label={s} />
                        ))}
                      </Stack>
                    </TableCell>
                    <TableCell align="right">{k.request_count}</TableCell>
                    <TableCell>
                      <Chip size="small" color={k.is_active ? 'success' : 'default'} label={k.is_active ? 'active' : 'revoked'} />
                    </TableCell>
                    <TableCell align="right">
                      {k.is_active && (
                        <Button
                          size="small"
                          color="error"
                          variant="text"
                          onClick={() =>
                            revokeApiKey
                              .mutateAsync(k.id)
                              .then(() => setSnack({ message: 'Key revoked.', severity: 'success' }))
                              .catch(() => setSnack({ message: 'Could not revoke.', severity: 'error' }))
                          }
                        >
                          Revoke
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      <Dialog aria-labelledby="dialog-title-1" open={webhookOpen} onClose={() => setWebhookOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1">Register a webhook</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Name"
              value={webhookForm.name}
              onChange={(e) => setWebhookForm({ ...webhookForm, name: e.target.value })}
              size="small"
              required
            />
            <TextField
              label="URL"
              value={webhookForm.url}
              onChange={(e) => setWebhookForm({ ...webhookForm, url: e.target.value })}
              size="small"
              placeholder="https://partner.example/hooks/intelliattend"
              required
            />
            <TextField
              label="Events"
              value={webhookForm.events}
              onChange={(e) => setWebhookForm({ ...webhookForm, events: e.target.value })}
              size="small"
              helperText="Comma separated. Leave empty for everything."
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setWebhookOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitWebhook} disabled={registerWebhook.isPending}>
            Register
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={keyOpen} onClose={() => setKeyOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-2">Mint an API key</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Name"
              value={keyForm.name}
              onChange={(e) => setKeyForm({ ...keyForm, name: e.target.value })}
              size="small"
              required
            />
            <TextField
              label="Scopes"
              value={keyForm.scopes}
              onChange={(e) => setKeyForm({ ...keyForm, scopes: e.target.value })}
              size="small"
              helperText="Comma separated, e.g. reports:read, students:read"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setKeyOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitKey} disabled={createApiKey.isPending}>
            Mint key
          </Button>
        </DialogActions>
      </Dialog>

      {/* the one-time secret */}
      <Dialog aria-labelledby="dialog-title-3" open={Boolean(revealed)} onClose={() => setRevealed(null)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-3">{revealed?.label}</DialogTitle>
        <DialogContent>
          <TextField
            value={revealed?.value ?? ''}
            fullWidth
            multiline
            size="small"
            slotProps={{ htmlInput: { readOnly: true, style: { fontFamily: 'monospace' } } }}
          />
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setRevealed(null)}>
            I have copied it
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
