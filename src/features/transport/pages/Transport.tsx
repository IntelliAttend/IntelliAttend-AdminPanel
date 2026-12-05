/**
 * Transport — the institution's view of bus tap history.
 *
 * This page exists so the `transport` module switch has a visible consequence:
 * when the module is off, the route and nav entry disappear, and the admin API
 * behind this table is refused by the same module gate.
 */

import { Box, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Bus } from 'lucide-react'
import apiClient from '@config/apiClient'
import { Reveal } from '@shared/components/Reveal'

interface TapEvent {
  id: number
  trip_id: number
  device_id: number
  card_uid: string
  direction: 'IN' | 'OUT'
  lat: number | null
  lng: number | null
  detected_at: string | null
  received_at: string | null
}

const when = (value: string | null) =>
  value ? new Date(value).toLocaleString() : '—'

export default function Transport() {
  const { data, isLoading, isError } = useQuery<TapEvent[]>({
    queryKey: ['transport', 'tap-events'],
    queryFn: async () => (await apiClient.get('/api/v1/admin/transport/tap-events', { params: { limit: 100 } })).data,
    staleTime: 30_000,
    retry: 1,
  })

  return (
    <Reveal>
      <Stack spacing={2.5}>
        <Box>
          <Stack direction="row" alignItems="center" spacing={1.25}>
            <Bus size={22} />
            <Typography variant="h5" fontWeight={700}>Transport</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Bus boarding history reported by devices. Requires the transport module.
          </Typography>
        </Box>

        {isError ? (
          <Typography color="error">Could not load tap events. Check the transport module entitlement.</Typography>
        ) : isLoading ? (
          <Typography color="text.secondary">Loading tap events…</Typography>
        ) : !data || data.length === 0 ? (
          <Typography color="text.secondary">No tap events recorded yet.</Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>When</TableCell>
                  <TableCell>Trip</TableCell>
                  <TableCell>Card</TableCell>
                  <TableCell>Direction</TableCell>
                  <TableCell>Position</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell>{when(event.received_at)}</TableCell>
                    <TableCell>#{event.trip_id}</TableCell>
                    <TableCell>{event.card_uid}</TableCell>
                    <TableCell>
                      <Chip size="small" label={event.direction} color={event.direction === 'IN' ? 'success' : 'default'} />
                    </TableCell>
                    <TableCell>
                      {event.lat != null && event.lng != null
                        ? `${event.lat.toFixed(5)}, ${event.lng.toFixed(5)}`
                        : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Stack>
    </Reveal>
  )
}
