import { useState } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  TextField,
  MenuItem,
  Button,
  Switch,
  FormControlLabel,
  Stack,
  Alert,
  Snackbar,
  Chip,
} from '@mui/material'
import { SendHorizonal, ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useCreateNotification } from '../hooks/useNotifications'
import type { NotificationPriority, NotificationType, SourceType } from '../types'

const priorities: { value: NotificationPriority; label: string; color: 'error' | 'warning' | 'info' }[] = [
  { value: 'P1', label: 'P1 - Critical', color: 'error' },
  { value: 'P2', label: 'P2 - Important', color: 'warning' },
  { value: 'P3', label: 'P3 - Standard', color: 'info' },
]

const notificationTypes: { value: NotificationType; label: string }[] = [
  { value: 'broadcast', label: 'Broadcast' },
  { value: 'emergency', label: 'Emergency' },
  { value: 'attendance', label: 'Attendance' },
  { value: 'academic', label: 'Academic' },
  { value: 'placement', label: 'Placement' },
  { value: 'system', label: 'System' },
]

const NotificationCreate = () => {
  const navigate = useNavigate()
  const createMutation = useCreateNotification()
  const [success, setSuccess] = useState(false)

  const [form, setForm] = useState({
    title: '',
    body: '',
    priority: 'P3' as NotificationPriority,
    notification_type: 'broadcast' as NotificationType,
    source_type: 'admin' as SourceType,
    requires_acknowledgement: false,
    target_scope: 'institution',
    target_dept: '',
    target_section: '',
  })

  const buildTargetSpec = () => {
    const spec: Record<string, unknown> = { scope: form.target_scope }
    if (form.target_scope === 'department' && form.target_dept) {
      spec.refs = [form.target_dept]
    }
    if (form.target_scope === 'section' && form.target_section) {
      spec.refs = [form.target_section]
    }
    return spec
  }

  const handleSubmit = async () => {
    try {
      await createMutation.mutateAsync({
        title: form.title,
        body: form.body,
        priority: form.priority,
        notification_type: form.notification_type,
        source_type: form.source_type,
        target_spec: buildTargetSpec(),
        requires_acknowledgement: form.requires_acknowledgement,
      })
      setSuccess(true)
      setTimeout(() => navigate('../notifications'), 1500)
    } catch {
      // error handled by mutation state
    }
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
        <Button
          variant="text"
          startIcon={<ArrowLeft size={18} />}
          onClick={() => navigate('../notifications')}
        >
          Back
        </Button>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Create Mobile Push Notification
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Compose and dispatch a push notification to Student & Faculty mobile applications.
          </Typography>
        </Box>
      </Box>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Stack spacing={3}>
                <TextField
                  label="Title"
                  fullWidth
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />

                <TextField
                  label="Message Body"
                  fullWidth
                  required
                  multiline
                  rows={5}
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                />

                <Grid container spacing={2}>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      select
                      label="Priority"
                      fullWidth
                      value={form.priority}
                      onChange={(e) =>
                        setForm({ ...form, priority: e.target.value as NotificationPriority })
                      }
                    >
                      {priorities.map((p) => (
                        <MenuItem key={p.value} value={p.value}>
                          <Chip label={p.label} size="small" color={p.color} />
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      select
                      label="Type"
                      fullWidth
                      value={form.notification_type}
                      onChange={(e) =>
                        setForm({ ...form, notification_type: e.target.value as NotificationType })
                      }
                    >
                      {notificationTypes.map((t) => (
                        <MenuItem key={t.value} value={t.value}>
                          {t.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                </Grid>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
                Targeting
              </Typography>
              <Stack spacing={2}>
                <TextField
                  select
                  label="Audience"
                  fullWidth
                  value={form.target_scope}
                  onChange={(e) => setForm({ ...form, target_scope: e.target.value })}
                >
                  <MenuItem value="institution">All Users (Institution-wide)</MenuItem>
                  <MenuItem value="faculty">All Faculty</MenuItem>
                  <MenuItem value="students">All Students</MenuItem>
                  <MenuItem value="department">By Department</MenuItem>
                  <MenuItem value="section">By Section</MenuItem>
                </TextField>

                {form.target_scope === 'department' && (
                  <TextField
                    label="Department ID"
                    fullWidth
                    placeholder="e.g. dept-cs"
                    value={form.target_dept}
                    onChange={(e) => setForm({ ...form, target_dept: e.target.value })}
                  />
                )}

                {form.target_scope === 'section' && (
                  <TextField
                    label="Section ID"
                    fullWidth
                    placeholder="e.g. SEC-A1"
                    value={form.target_section}
                    onChange={(e) => setForm({ ...form, target_section: e.target.value })}
                  />
                )}

                <FormControlLabel
                  control={
                    <Switch
                      checked={form.requires_acknowledgement}
                      onChange={(e) =>
                        setForm({ ...form, requires_acknowledgement: e.target.checked })
                      }
                    />
                  }
                  label="Require Acknowledgement"
                />
              </Stack>
            </CardContent>
          </Card>

          <Card sx={{ mt: 3 }}>
            <CardContent sx={{ p: 3 }}>
              <Button
                variant="contained"
                fullWidth
                size="large"
                startIcon={<SendHorizonal size={18} />}
                onClick={handleSubmit}
                disabled={!form.title || !form.body || createMutation.isPending}
                sx={{ mb: 1 }}
              >
                {createMutation.isPending ? 'Dispatching...' : 'Send Notification'}
              </Button>

              {createMutation.isError && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {createMutation.error?.message?.includes('404')
                      ? 'Endpoint not found — check server is running'
                      : createMutation.error?.message?.includes('401')
                      ? 'Not authenticated — please log in again'
                      : createMutation.error?.message || 'Failed to send notification.'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                    {String(createMutation.error?.cause || '')}
                  </Typography>
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Snackbar open={success} autoHideDuration={3000} onClose={() => setSuccess(false)}>
        <Alert severity="success" sx={{ width: '100%' }}>
          Notification dispatched successfully!
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default NotificationCreate
