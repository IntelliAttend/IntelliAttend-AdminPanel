import { Box, Grid, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, alpha, useTheme } from '@mui/material'
import { ReceiptText, Wallet } from 'lucide-react'
import { AdmissionEmptyState, AdmissionSectionCard, AdmissionTab } from './AdmissionSectionCard'
import { useFeeLedger, type FeeLedger } from '@features/fees/hooks/useFees'
import { formatCurrency } from '@shared/utils/currency'

interface Props {
  studentId: string | null
  /** Ledger embedded in the admission detail response. */
  ledger?: FeeLedger | null
}

export default function FeeRecordTab({ studentId, ledger: embeddedLedger }: Props) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const embedded = embeddedLedger !== undefined
  const { data: fetchedLedger, isLoading: fetching, isError: fetchError } = useFeeLedger(
    !embedded ? studentId ?? undefined : undefined,
  )
  const ledger = embedded ? embeddedLedger : fetchedLedger
  const isLoading = !embedded && fetching
  const isError = !embedded && fetchError

  if (!studentId) {
    return (
      <AdmissionTab title="Fee record" subtitle="What the student owes, has paid and the balance.">
        <AdmissionSectionCard icon={Wallet} title="Fee record" tint="#f59e0b">
          <AdmissionEmptyState
            icon={Wallet}
            title="No student record yet"
            hint="Complete the admission workflow (submit → agree fee → approve → enrol) to create the student and manage fees."
          />
        </AdmissionSectionCard>
      </AdmissionTab>
    )
  }

  const totals = ledger?.totals
  const lines = ledger?.lines ?? []
  const summaryCards = [
    { label: 'Agreed', value: totals?.agreed, color: undefined, tint: '#0d9488' },
    { label: 'Paid', value: totals?.paid, color: 'success.main' as const, tint: '#10b981' },
    { label: 'Adjusted', value: totals?.adjusted, color: undefined, tint: '#8b5cf6' },
    { label: 'Refunded', value: totals?.refunded, color: 'warning.main' as const, tint: '#f59e0b' },
    { label: 'Due', value: totals?.due, color: 'error.main' as const, tint: '#ef4444' },
  ]

  return (
    <AdmissionTab title="Fee record" subtitle="What the student owes, has paid and the balance.">
      <AdmissionSectionCard
        icon={Wallet}
        title="Fee summary"
        subtitle="Agreed, paid and balance for this academic year."
        tint="#f59e0b"
      >
        {isLoading ? (
          <Grid container spacing={1.5}>
            {[0, 1, 2, 3, 4].map((i) => (
              <Grid key={i} size={{ xs: 6, sm: 2.4 }}>
                <Skeleton variant="rounded" height={78} sx={{ borderRadius: 2 }} />
              </Grid>
            ))}
          </Grid>
        ) : (
          <Grid container spacing={1.5}>
            {summaryCards.map((c) => (
              <Grid key={c.label} size={{ xs: 6, sm: 2.4 }}>
                <Box sx={{
                  p: 1.75, height: '100%', borderRadius: 2.25, border: '1px solid', borderColor: 'divider',
                  bgcolor: isDark ? alpha(c.tint, 0.08) : alpha(c.tint, 0.035),
                }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block' }}>
                    {c.label}
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: c.color, lineHeight: 1.25, mt: 0.25 }}>
                    {formatCurrency(Number(c.value ?? 0))}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        )}
      </AdmissionSectionCard>

      <AdmissionSectionCard
        icon={ReceiptText}
        title="Fee breakdown"
        subtitle="Head-wise agreed amount, payments, adjustments and balance."
        tint="#0d9488"
      >
        {isLoading ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={38} sx={{ borderRadius: 2 }} />)}
          </Box>
        ) : isError ? (
          <AdmissionEmptyState icon={ReceiptText} title="Failed to load fee ledger" hint="Refresh the page or try again." />
        ) : lines.length === 0 ? (
          <AdmissionEmptyState
            icon={ReceiptText}
            title="No fee lines yet"
            hint="Apply a fee structure to create the fee agreement."
          />
        ) : (
          <TableContainer sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider', overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: isDark ? alpha('#fff', 0.025) : '#f8fafc' }}>
                  {['Fee head', 'Agreed', 'Paid', 'Adjusted', 'Refunded', 'Due'].map((head) => (
                    <TableCell
                      key={head}
                      align={head === 'Fee head' ? 'left' : 'right'}
                      sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, py: 1.25 }}
                    >
                      {head}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {lines.map((l) => (
                  <TableRow key={l.head_id ?? 'unallocated'} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{l.head_name ?? l.head_code ?? l.head_id ?? 'Unallocated'}</TableCell>
                    <TableCell align="right">{formatCurrency(Number(l.agreed ?? 0))}</TableCell>
                    <TableCell align="right" sx={{ color: 'success.main', fontWeight: 600 }}>{formatCurrency(Number(l.paid ?? 0))}</TableCell>
                    <TableCell align="right">{formatCurrency(Number(l.adjusted ?? 0))}</TableCell>
                    <TableCell align="right">{formatCurrency(Number(l.refunded ?? 0))}</TableCell>
                    <TableCell align="right" sx={{ color: Number(l.due ?? 0) > 0 ? 'error.main' : 'text.primary', fontWeight: 700 }}>
                      {formatCurrency(Number(l.due ?? 0))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </AdmissionSectionCard>
    </AdmissionTab>
  )
}
