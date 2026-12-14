import { useState } from 'react'
import {
  Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions,
  DialogContent, DialogTitle, Stack, Typography,
} from '@mui/material'
import {
  useCancelMediaPush, useSetCalendarActionEnabled, useTenantAutomations, useTestAutomation,
} from '../api/usePlatform'
import { EmptyState, ErrorState, InlineLoader, StatusChip } from '../ui'

function humanWhen(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString()
}

export default function AutomationsScreen({ institutionId, tenantName, notify, fail }: {
  institutionId: string
  tenantName?: string
  notify: (message: string) => void
  fail: (e: unknown) => void
}) {
  const automations = useTenantAutomations(institutionId)
  const setEnabled = useSetCalendarActionEnabled()
  const cancelPush = useCancelMediaPush()
  const testRun = useTestAutomation()
  const [testResults, setTestResults] = useState<Record<string, { would_fire: boolean; reason: string }>>({})
  const [cancelTarget, setCancelTarget] = useState<any>(null)

  const items: any[] = automations.data?.items ?? []

  const runTest = (item: any) => testRun.mutate(
    { institutionId, kind: item.kind, itemId: item.id },
    {
      onSuccess: (out: any) => setTestResults((prev) => ({ ...prev, [item.id]: out })),
      onError: fail,
    },
  )

  return (
    <Stack spacing={2}>
      <Alert severity="info">
        Every automation for <strong>{tenantName ?? institutionId}</strong> in one place. Rules are
        created in the tenant portal (Calendar → Scheduled actions, SmartBoards → Media Push);
        here you can oversee them, pause/resume calendar rules, cancel scheduled pushes, and
        dry-run a rule to see whether it would fire right now.
      </Alert>
      {automations.isLoading ? (
        <InlineLoader label="Loading automations…" />
      ) : automations.isError ? (
        <ErrorState message="Could not load automations." onRetry={() => automations.refetch()} />
      ) : (
        items.length === 0 ? (
          <EmptyState
            title="No automations yet"
            message="Scheduled calendar actions and media pushes for this tenant will appear here."
            icon="▶"
          />
        ) : (
          <Stack spacing={1.5}>
            {items.map((item: any) => {
              const result = testResults[item.id]
              const isCalendar = item.kind === 'calendar_action'
              return (
                <Card key={`${item.kind}-${item.id}`} variant="outlined">
                  <CardContent>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      <Typography variant="subtitle1" fontWeight={700}>
                        {isCalendar ? '⏰' : '🖼'} {item.name}
                      </Typography>
                      {isCalendar ? (
                        <Chip size="small" color={item.enabled ? 'success' : 'default'}
                          label={item.enabled ? 'Active' : 'Paused'} />
                      ) : (
                        <StatusChip status={item.status} />
                      )}
                      <Box sx={{ flex: 1 }} />
                      <Button size="small" variant="outlined" disabled={testRun.isPending}
                        onClick={() => runTest(item)}>Test run</Button>
                      {isCalendar ? (
                        <Button size="small" variant="outlined"
                          disabled={setEnabled.isPending}
                          onClick={() => setEnabled.mutate(
                            { institutionId, actionId: Number(item.id), enabled: !item.enabled },
                            {
                              onSuccess: () => notify(item.enabled ? 'Automation paused.' : 'Automation resumed.'),
                              onError: fail,
                            },
                          )}>
                          {item.enabled ? 'Pause' : 'Resume'}
                        </Button>
                      ) : (
                        <Button size="small" color="error" variant="outlined"
                          disabled={cancelPush.isPending}
                          onClick={() => setCancelTarget(item)}>
                          Cancel push
                        </Button>
                      )}
                    </Stack>
                    <Stack spacing={0.25} sx={{ mt: 1 }}>
                      <Typography variant="body2"><strong>When:</strong> {item.when_text}</Typography>
                      <Typography variant="body2"><strong>Do:</strong> {item.do_text}</Typography>
                      <Typography variant="body2"><strong>Audience:</strong> {item.audience_text}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Last run: {item.last_run_at ?? 'never'} · Next: {humanWhen(item.next_run_at)}
                      </Typography>
                    </Stack>
                    {result && (
                      <Alert severity={result.would_fire ? 'success' : 'info'} sx={{ mt: 1.5 }}>
                        {result.would_fire ? 'Would fire now. ' : 'Would not fire now. '}{result.reason}
                      </Alert>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </Stack>
        )
      )}

      <Dialog open={!!cancelTarget} onClose={() => setCancelTarget(null)} fullWidth maxWidth="xs">
        <DialogTitle>Cancel push — {cancelTarget?.name}?</DialogTitle>
        <DialogContent>
          <Alert severity="warning">
            This scheduled media push will be cancelled and will not reach its boards.
            The media itself is not deleted.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelTarget(null)}>Keep push</Button>
          <Button variant="contained" color="error" disabled={cancelPush.isPending}
            onClick={() => cancelTarget && cancelPush.mutate(
              { institutionId, sessionId: cancelTarget.id },
              {
                onSuccess: () => { notify('Scheduled push cancelled.'); setCancelTarget(null) },
                onError: fail,
              },
            )}>Cancel push</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
