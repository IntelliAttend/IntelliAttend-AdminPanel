/** Independent fee screens — each owns its own route, no shared tab strip. */
import { useState } from 'react'
import { Box, Card, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { formatCurrency } from '@shared/utils/currency'
import { Reveal } from '@shared/components/Reveal'
import SetupGuide from '../../structure/components/SetupGuide'
import CatalogueManager from '../components/CatalogueManager'
import StructureManager from '../components/StructureManager'
import FeeOperations from '../components/FeeOperations'
import ReceiptsPanel from '../components/ReceiptsPanel'
import RefundsAdjustmentsPanel from '../components/RefundsAdjustmentsPanel'
import FeeReportsPanel from '../components/FeeReportsPanel'
import { useFeeInstalments } from '../hooks/useFees'

const SETUP_LINE = 'Fee structures belong to a course (and its intake batch). Create the campus and course first, then configure fees here — admissions cannot agree a fee until a structure exists.'

function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
      <Reveal>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 2 }}>{title}</Typography>
      </Reveal>
      <SetupGuide required={['campus', 'course']} contextLine={SETUP_LINE} />
      {children}
    </Box>
  )
}

export function FeesCatalogue() {
  return <Screen title="Fee catalogue"><CatalogueManager /></Screen>
}

export function FeesStructures() {
  return <Screen title="Fee structures"><StructureManager /></Screen>
}

export function FeesOperations() {
  return <Screen title="Fee operations"><FeeOperations /></Screen>
}

export function FeesReceipts() {
  return <Screen title="Fee receipts"><ReceiptsPanel /></Screen>
}

export function FeesRefunds() {
  return <Screen title="Refunds & adjustments"><RefundsAdjustmentsPanel /></Screen>
}

export function FeesReports() {
  return <Screen title="Fee reports & coverage"><FeeReportsPanel /></Screen>
}

export function FeesInstalments() {
  const [instStudent, setInstStudent] = useState('')
  const { data: instalments = [], isLoading } = useFeeInstalments(instStudent || undefined)
  return (
    <Screen title="Instalments">
      <Card sx={{ p: 2, mb: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Instalment schedule</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
          <TextField size="small" label="Student ID" value={instStudent} onChange={(e) => setInstStudent(e.target.value)} sx={{ minWidth: 280 }} />
        </Stack>
        {!instStudent && <Typography color="text.secondary" variant="body2">Enter a student ID to view its dated instalments.</Typography>}
        {instStudent && isLoading && <Typography variant="body2">Loading...</Typography>}
        {instStudent && !isLoading && instalments.length === 0 && (
          <Typography color="text.secondary" variant="body2">No instalments for the current academic year.</Typography>
        )}
        {instalments.length > 0 && (
          <Table size="small">
            <TableHead><TableRow>
              <TableCell>#</TableCell><TableCell>Head</TableCell><TableCell>Due date</TableCell>
              <TableCell align="right">Amount</TableCell><TableCell>Currency</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {instalments.map((inst) => (
                <TableRow key={inst.id}>
                  <TableCell>{inst.sequence}</TableCell>
                  <TableCell>{inst.head_name ?? inst.head_code ?? inst.head_id ?? '-'}</TableCell>
                  <TableCell>{inst.due_date ? new Date(inst.due_date).toLocaleDateString() : '-'}</TableCell>
                  <TableCell align="right">{formatCurrency(inst.amount, inst.currency_code ?? 'INR')}</TableCell>
                  <TableCell>{inst.currency_code ?? 'INR'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </Screen>
  )
}
