/**
 * The student's lifecycle, in one panel.
 *
 * One student, the whole spine: their admission, what they owe, what they
 * scored, anything against them, and where their exit stands. The office
 * should not have to open four screens to answer "how is this student
 * doing?".
 *
 * Every figure here comes from the server, computed live. The dues are
 * recomputed by the fee ledger, and the exit gates are recomputed at the
 * moment a certificate is issued.
 */

import {
  Alert,
  Box,
  Card,
  Chip,
  CircularProgress,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { Award, FileBadge, ShieldAlert, Wallet } from 'lucide-react'
import { useExitBlocking, useStudentDiscipline } from '../../discipline/hooks/useDiscipline'
import { useFeeLedger } from '../../fees/hooks/useFees'
import { useExitRequests } from '../../exit/hooks/useExits'
import { useTranscript } from '../../academics/hooks/useAcademics'

const money = (n: number | null | undefined) =>
  (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode
  title: string
  children: React.ReactNode
}) {
  return (
    <Card sx={{ p: 3, borderRadius: 3, mb: 2 }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
        {icon}
        <Typography variant="subtitle1" fontWeight={700}>
          {title}
        </Typography>
      </Stack>
      {children}
    </Card>
  )
}

export default function StudentLifecycle({ studentId }: { studentId: string }) {
  const { data: ledger, isLoading: ledgerLoading } = useFeeLedger(studentId)
  const { data: transcript } = useTranscript(studentId)
  const { data: discipline = [] } = useStudentDiscipline(studentId)
  const { data: blocking = [] } = useExitBlocking(studentId)
  const { data: exits = [] } = useExitRequests()

  const exit = exits.find((e) => e.student_id === studentId)

  return (
    <Box>
      <Section
        icon={<Wallet size={18} color="#0d9488" />}
        title="Fees"
      >
        {ledgerLoading && <CircularProgress size={20} />}
        {ledger && (
          <Stack direction="row" spacing={1} flexWrap="wrap">
            <Chip size="small" label={`Agreed ${money(ledger.totals.agreed)}`} />
            <Chip size="small" color="success" label={`Paid ${money(ledger.totals.paid)}`} />
            <Chip
              size="small"
              color={ledger.totals.due > 0 ? 'error' : 'default'}
              label={`Due ${money(ledger.totals.due)}`}
            />
            {ledger.lines.length === 0 && (
              <Typography variant="caption" color="text.secondary">
                No fee structure agreed yet.
              </Typography>
            )}
          </Stack>
        )}
      </Section>

      <Section icon={<Award size={18} color="#0d9488" />} title="Results">
        {!transcript && <Typography variant="caption" color="text.secondary">No marks recorded.</Typography>}
        {transcript && transcript.count > 0 && (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {transcript.total_obtained} of {transcript.total_maximum} · {transcript.percentage}%
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Exam</TableCell>
                    <TableCell>Subject</TableCell>
                    <TableCell align="right">Marks</TableCell>
                    <TableCell align="right">Max</TableCell>
                    <TableCell>Grade</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {transcript.entries.slice(0, 8).map((e, i) => (
                    <TableRow key={i}>
                      <TableCell>{e.exam}</TableCell>
                      <TableCell>{e.subject_name}</TableCell>
                      <TableCell align="right">{e.marks_obtained ?? '—'}</TableCell>
                      <TableCell align="right">{e.max_marks}</TableCell>
                      <TableCell>{e.grade ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            {transcript.count > 8 && (
              <Typography variant="caption" color="text.secondary">
                and {transcript.count - 8} more
              </Typography>
            )}
          </>
        )}
      </Section>

      <Section icon={<ShieldAlert size={18} color="#ef4444" />} title="Conduct">
        {discipline.length === 0 && (
          <Typography variant="caption" color="text.secondary">
            Nothing recorded.
          </Typography>
        )}
        {discipline.length > 0 && (
          <Stack spacing={0.5}>
            {discipline.map((r) => (
              <Stack key={r.id} direction="row" spacing={1} alignItems="center">
                <Chip
                  size="small"
                  color={r.status === 'open' ? 'error' : 'success'}
                  label={r.type_name ?? r.type_code}
                />
                <Typography variant="caption" color="text.secondary">
                  {r.status}
                  {r.occurred_on ? ` · ${r.occurred_on}` : ''}
                </Typography>
              </Stack>
            ))}
          </Stack>
        )}
        {blocking.length > 0 && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {blocking.length} open case(s) block a transfer certificate for this student.
          </Alert>
        )}
      </Section>

      <Section icon={<FileBadge size={18} color="#0d9488" />} title="Exit">
        {!exit && (
          <Typography variant="caption" color="text.secondary">
            No exit request raised.
          </Typography>
        )}
        {exit && (
          <Stack spacing={1}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip size="small" label={exit.status} />
              {exit.destination && (
                <Typography variant="caption" color="text.secondary">
                  to {exit.destination}
                </Typography>
              )}
            </Stack>
            <Divider />
            <Typography variant="caption" color="text.secondary">
              The certificate is issued only when dues, documents and conduct all clear.
            </Typography>
          </Stack>
        )}
      </Section>
    </Box>
  )
}
