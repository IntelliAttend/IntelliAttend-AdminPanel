import { Box, Card, CircularProgress, Grid, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useFeeLedger, type FeeLedger } from '@features/fees/hooks/useFees'

interface Props {
  studentId: string | null
  /** Ledger embedded in the admission detail response. */
  ledger?: FeeLedger | null
}

const money = (n: number | null | undefined) =>
  (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function FeeRecordTab({ studentId, ledger: embeddedLedger }: Props) {
  const embedded = embeddedLedger !== undefined
  const { data: fetchedLedger, isLoading: fetching, isError: fetchError } = useFeeLedger(
    !embedded ? studentId ?? undefined : undefined,
  )
  const ledger = embedded ? embeddedLedger : fetchedLedger
  const isLoading = !embedded && fetching
  const isError = !embedded && fetchError

  if (!studentId) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Fee record</Typography>
        <Card sx={{ p: 3, textAlign: 'center' }}>
          <Typography color="text.secondary">
            No student record yet. Complete the admission workflow (submit → agree fee → approve → enrol)
            to create the student and manage fees.
          </Typography>
        </Card>
      </Box>
    )
  }

  const totals = ledger?.totals
  const lines = ledger?.lines ?? []

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Fee record</Typography>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          { label: 'Agreed', value: totals?.agreed, color: undefined },
          { label: 'Paid', value: totals?.paid, color: 'success.main' },
          { label: 'Adjusted', value: totals?.adjusted, color: undefined },
          { label: 'Refunded', value: totals?.refunded, color: 'warning.main' },
          { label: 'Due', value: totals?.due, color: 'error.main' },
        ].map((c) => (
          <Grid key={c.label} size={{ xs: 6, sm: 2.4 }}>
            <Card sx={{ p: 2, textAlign: 'center' }}>
              <Typography variant="caption" color="text.secondary">{c.label}</Typography>
              <Typography variant="h6" fontWeight={700} color={c.color}>{money(c.value)}</Typography>
            </Card>
          </Grid>
        ))}
      </Grid>

      {isLoading ? (
        <Box sx={{ py: 3, textAlign: 'center' }}><CircularProgress size={22} /></Box>
      ) : isError ? (
        <Card sx={{ p: 3, textAlign: 'center' }}><Typography color="error">Failed to load fee ledger.</Typography></Card>
      ) : lines.length === 0 ? (
        <Card sx={{ p: 3, textAlign: 'center' }}>
          <Typography color="text.secondary">No fee lines yet. Apply a fee structure first.</Typography>
        </Card>
      ) : (
        <Card>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Fee head</TableCell>
                <TableCell align="right">Agreed</TableCell>
                <TableCell align="right">Paid</TableCell>
                <TableCell align="right">Adjusted</TableCell>
                <TableCell align="right">Refunded</TableCell>
                <TableCell align="right">Due</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {lines.map((l) => (
                <TableRow key={l.head_id}>
                  <TableCell>{l.head_name ?? l.head_code ?? l.head_id}</TableCell>
                  <TableCell align="right">{money(l.agreed)}</TableCell>
                  <TableCell align="right">{money(l.paid)}</TableCell>
                  <TableCell align="right">{money(l.adjusted)}</TableCell>
                  <TableCell align="right">{money(l.refunded)}</TableCell>
                  <TableCell align="right">{money(l.due)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </Box>
  )
}
