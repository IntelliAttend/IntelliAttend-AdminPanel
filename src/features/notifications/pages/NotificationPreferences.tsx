import {
  Box,
  Typography,
  Card,
  CardContent,
  Switch,
  FormControlLabel,
  Stack,
  TextField,
  MenuItem,
  Alert,
  CircularProgress,
} from '@mui/material'
import { Bell } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  useNotificationPreferences,
  useUpdatePreference,
} from '../hooks/useNotifications'
import type { NotificationPreference } from '../types'

const channelLabels: Record<string, string> = {
  ws: 'WebSocket (Real-time)',
  fcm: 'Push Notification (Mobile)',
  email: 'Email Digest',
}

const priorityOptions = [
  { value: 'P1', label: 'Only Emergency (P1)' },
  { value: 'P2', label: 'Important & Above (P2+)' },
  { value: 'P3', label: 'All Notifications (P3+)' },
]

const NotificationPreferences = () => {
  const { data: prefs, isLoading } = useNotificationPreferences()
  const updateMutation = useUpdatePreference()

  const handleToggle = (pref: NotificationPreference) => {
    updateMutation.mutate({
      channel: pref.channel,
      priority_min: pref.priority_min,
      enabled: !pref.enabled,
    })
  }

  const handlePriorityChange = (pref: NotificationPreference, priority_min: string) => {
    updateMutation.mutate({
      channel: pref.channel,
      priority_min,
      enabled: pref.enabled,
    })
  }

  return (
    <Box>
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Notification Preferences
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Configure how and when you receive notifications.
        </Typography>
      </Box>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Stack spacing={3} maxWidth={600}>
        {prefs?.map((pref) => (
          <Card key={pref.channel}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Bell size={20} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {channelLabels[pref.channel] || pref.channel}
                  </Typography>
                </Box>
                <FormControlLabel
                  control={
                    <Switch
                      checked={pref.enabled}
                      onChange={() => handleToggle(pref)}
                    />
                  }
                  label=""
                />
              </Box>

              {pref.enabled && (
                <TextField
                  select
                  size="small"
                  label="Minimum Priority"
                  value={pref.priority_min}
                  onChange={(e) => handlePriorityChange(pref, e.target.value)}
                  sx={{ maxWidth: 250 }}
                >
                  {priorityOptions.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </MenuItem>
                  ))}
                </TextField>
              )}

              {pref.enabled && pref.priority_min === 'P1' && (
                <Alert severity="info" sx={{ mt: 2, py: 0.5 }}>
                  Only emergency alerts will be sent through this channel.
                </Alert>
              )}
            </CardContent>
          </Card>
        ))}

        {updateMutation.isSuccess && (
          <Alert severity="success">Preferences updated.</Alert>
        )}
      </Stack>
      )}
      </Reveal>
    </Box>
  )
}

export default NotificationPreferences
