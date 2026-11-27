import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Checkbox, CircularProgress, FormControlLabel,
  Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import {
  idcardPlatformKeys, listFeatures, listInstitutionFeatures,
  platformErrorMessage, setInstitutionFeature, setPlatformFeature,
} from '../api/idcardPlatformApi'

export default function IdCardPlatformFeatures() {
  const queryClient = useQueryClient()
  const [institutionId, setInstitutionId] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const features = useQuery({ queryKey: idcardPlatformKeys.features, queryFn: listFeatures })
  const institutionFeatures = useQuery({
    queryKey: [...idcardPlatformKeys.institutionFeatures, institutionId],
    queryFn: () => listInstitutionFeatures(institutionId),
    enabled: institutionId.trim().length > 0,
  })

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.all })
  const platformMutation = useMutation({
    mutationFn: ({ code, enabled }: { code: string; enabled: boolean }) => setPlatformFeature(code, enabled),
    onSuccess: () => { setFeedback({ text: 'Platform availability updated.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })
  const institutionMutation = useMutation({
    mutationFn: ({ code, enabled }: { code: string; enabled: boolean }) =>
      setInstitutionFeature(institutionId, code, enabled),
    onSuccess: () => { setFeedback({ text: 'Institution availability updated.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Platform features</Typography>
        <Typography variant="body2" color="text.secondary">
          Super Admin controls availability. RFID and QR are independent features; institutions configure local use.
        </Typography>
      </Box>
      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Card sx={{ p: 2, boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
        <TextField
          size="small"
          label="Institution ID"
          placeholder="e.g. mrcet"
          value={institutionId}
          onChange={(e) => setInstitutionId(e.target.value)}
          sx={{ minWidth: 220 }}
        />
      </Card>

      <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, overflow: 'hidden' }}>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Feature</TableCell><TableCell>Category</TableCell>
                <TableCell>Platform</TableCell><TableCell align="right">Institution</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {features.isLoading ? (
                <TableRow><TableCell colSpan={4}><CircularProgress size={18} /></TableCell></TableRow>
              ) : features.error ? (
                <TableRow><TableCell colSpan={4}><Alert severity="error">{platformErrorMessage(features.error)}</Alert></TableCell></TableRow>
              ) : (features.data ?? []).map((feature) => {
                const institution = (institutionFeatures.data ?? []).find((item) => item.code === feature.code)
                return (
                  <TableRow key={feature.code}>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{feature.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{feature.code}</Typography>
                    </TableCell>
                    <TableCell>{feature.category}</TableCell>
                    <TableCell>
                      <FormControlLabel
                        control={<Checkbox size="small" checked={feature.enabled} onChange={(e) => platformMutation.mutate({ code: feature.code, enabled: e.target.checked })} />}
                        label={feature.enabled ? 'Enabled' : 'Disabled'}
                      />
                    </TableCell>
                    <TableCell align="right">
                      {institutionId.trim() ? (
                        <FormControlLabel
                          control={<Checkbox size="small" checked={Boolean(institution?.enabled && feature.enabled)} disabled={!feature.configurable || !feature.enabled} onChange={(e) => institutionMutation.mutate({ code: feature.code, enabled: e.target.checked })} />}
                          label={institution?.enabled ? 'Enabled' : 'Disabled'}
                        />
                      ) : <Typography variant="caption" color="text.secondary">Enter an institution</Typography>}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Box>
      </Card>
      <Button onClick={() => invalidate()} size="small" sx={{ textTransform: 'none', alignSelf: 'flex-start' }}>Refresh</Button>
    </Stack>
  )
}
