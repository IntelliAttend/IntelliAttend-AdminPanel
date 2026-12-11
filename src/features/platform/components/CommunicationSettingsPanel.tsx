/**
 * Super-admin Communication allowance for one institution.
 *
 * Decides which channels the institution may send on (WhatsApp, SMS,
 * email, app push) and the monthly send quota per external channel.
 * The institution admin's Communication screen works inside exactly
 * this allowance; the server enforces it on every send.
 */
import { useEffect, useState } from 'react';
import { Box, Button, CircularProgress, Stack, Switch, TextField, Typography } from '@mui/material';
import {
  useCommunicationSettings,
  useSetCommunicationSettings,
} from '../api/platformApi';

const CHANNELS: Array<{ code: string; label: string; quota?: string }> = [
  { code: 'whatsapp', label: 'WhatsApp', quota: 'whatsapp_messages' },
  { code: 'sms', label: 'SMS', quota: 'sms_messages' },
  { code: 'email', label: 'Email', quota: 'email_messages' },
  { code: 'app', label: 'App push (Parent / Faculty apps)' },
];

export default function CommunicationSettingsPanel({
  institutionId,
  notify,
  fail,
}: {
  institutionId: string;
  notify: (message: string) => void;
  fail: (error: unknown) => void;
}) {
  const { data, isLoading, error } = useCommunicationSettings(institutionId);
  const setSettings = useSetCommunicationSettings();
  const [channels, setChannels] = useState<Record<string, boolean>>({});
  const [quotas, setQuotas] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!data) return;
    setChannels({ ...data.settings.channels });
    setQuotas(
      Object.fromEntries(
        CHANNELS.filter((c) => c.quota).map((c) => [
          c.quota as string,
          data.settings.quotas[c.quota as string] == null
            ? ''
            : String(data.settings.quotas[c.quota as string]),
        ]),
      ),
    );
  }, [data, institutionId]);

  if (error) {
    return (
      <Typography variant="body2" color="error">
        Could not load communication settings.
      </Typography>
    );
  }
  if (isLoading || !data) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={24} />
      </Box>
    );
  }

  const save = async () => {
    const parsedQuotas: Record<string, number | null> = {};
    for (const [resource, raw] of Object.entries(quotas)) {
      const trimmed = String(raw ?? '').trim();
      if (!trimmed) {
        parsedQuotas[resource] = null;
        continue;
      }
      const value = Number(trimmed);
      if (!Number.isInteger(value) || value < 0) {
        fail(new Error(`Quota for ${resource} must be a whole number or blank.`));
        return;
      }
      parsedQuotas[resource] = value;
    }
    try {
      await setSettings.mutateAsync({
        id: institutionId,
        channels,
        quotas: parsedQuotas,
      });
      notify('Communication allowance saved — effective immediately.');
    } catch (e) {
      fail(e);
    }
  };

  return (
    <Stack spacing={2} mt={2}>
      <Typography variant="body2" color="text.secondary">
        What this institution may send, and how much per month. Blank quota = unlimited.
        Saving pins these values for this institution, overriding its plan defaults.
        Authentication sends (admission OTP codes) still respect channel on/off but are
        exempt from quotas.
      </Typography>
      {CHANNELS.map((c) => {
        const status = data.channels[c.code];
        return (
          <Box
            key={c.code}
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              p: 2,
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              flexWrap: 'wrap',
            }}
          >
            <Box sx={{ flex: '1 1 220px' }}>
              <Typography variant="subtitle2">{c.label}</Typography>
              <Typography variant="caption" color="text.secondary">
                {status
                  ? `Used this month: ${status.used_this_month}${
                      status.limit != null ? ` / ${status.limit}` : ' / unlimited'
                    }`
                  : ''}
              </Typography>
            </Box>
            <Switch
              checked={channels[c.code] ?? true}
              onChange={(e) =>
                setChannels((prev) => ({ ...prev, [c.code]: e.target.checked }))
              }
              aria-label={`${c.label} enabled`}
            />
            {c.quota && (
              <TextField
                label="Messages / month"
                size="small"
                sx={{ width: 170 }}
                value={quotas[c.quota] ?? ''}
                onChange={(e) =>
                  setQuotas((prev) => ({ ...prev, [c.quota as string]: e.target.value }))
                }
                placeholder="blank = unlimited"
              />
            )}
          </Box>
        );
      })}
      <Box>
        <Button variant="contained" onClick={save} disabled={setSettings.isPending}>
          Save allowance
        </Button>
      </Box>
    </Stack>
  );
}
