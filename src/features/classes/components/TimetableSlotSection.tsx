import React from 'react'
import {
  Box, Typography, Card, CircularProgress, alpha, useTheme, Paper,
  Table, TableHead, TableBody, TableRow, TableCell, TableContainer,
} from '@mui/material'
import { CalendarDays } from 'lucide-react'
import { TimetableSlotCell } from './TimetableSlotCell'
import type { SlotDef } from '../hooks/useSlotDefinitions'

// Normalized view of a timetable slot that the Session Detail "Timetable Slot"
// section renders. Mirrors the Admin ClassData fields this grid reads, so the
// SAME rendering is shared verbatim between the Admin and Faculty session
// detail pages without duplicating any styling.
export interface TimetableSlotLike {
  dayOfWeek: string
  slotType?: string
  startTime?: string
  endTime?: string
  slotDefId?: string | number | null
  room?: string | null
  shortName?: string
  overrideFacultyName?: string | null
  classTeacher?: string
  overrideSubjectName?: string | null
  subjectName?: string
  overrideSubjectCode?: string | null
  subjectCode?: string
}

interface TimetableSlotSectionProps {
  slot: TimetableSlotLike | null
  loading?: boolean
  slotDefs?: SlotDef[]
}

// Fallback grid used when slot definitions aren't available for the current
// role (faculty can't call the admin slot-definitions endpoint). Same standard
// Period 1-6 + BIO BREAK + LUNCH BREAK blueprint and timings as the Faculty
// Timetable fallback, so the section always renders the full DAY/HR row —
// never a single squeezed period — exactly like Admin.
const FALLBACK_PERIOD_COLUMNS: Array<{
  type: 'slot' | 'break'
  label: string
  timeRange: string
  slotDefId: undefined
  startTime: string
  endTime: string
}> = [
  { type: 'slot', label: 'Period 1', timeRange: '09:30 - 10:20', slotDefId: undefined, startTime: '09:30', endTime: '10:20' },
  { type: 'slot', label: 'Period 2', timeRange: '10:20 - 11:10', slotDefId: undefined, startTime: '10:20', endTime: '11:10' },
  { type: 'break', label: 'BIO BREAK', timeRange: '11:10 - 11:20', slotDefId: undefined, startTime: '11:10', endTime: '11:20' },
  { type: 'slot', label: 'Period 3', timeRange: '11:20 - 12:10', slotDefId: undefined, startTime: '11:20', endTime: '12:10' },
  { type: 'break', label: 'LUNCH BREAK', timeRange: '12:10 - 12:50', slotDefId: undefined, startTime: '12:10', endTime: '12:50' },
  { type: 'slot', label: 'Period 4', timeRange: '12:50 - 13:50', slotDefId: undefined, startTime: '12:50', endTime: '13:50' },
  { type: 'slot', label: 'Period 5', timeRange: '13:50 - 14:50', slotDefId: undefined, startTime: '13:50', endTime: '14:50' },
  { type: 'slot', label: 'Period 6', timeRange: '14:50 - 15:50', slotDefId: undefined, startTime: '14:50', endTime: '15:50' },
]

// Exact rendering copy of the Admin Session Detail "Timetable Slot" section
// (the grid built from slot definitions, the single-day row, lab/break/period
// cells and the selected-slot highlight). Kept as a single shared source so the
// Faculty Session Detail renders pixel-for-pixel the same as the Admin one.
export const TimetableSlotSection: React.FC<TimetableSlotSectionProps> = ({ slot, loading = false, slotDefs = [] }) => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const effectiveSlot = slot

  return (
    <Card sx={{ p: 2, borderRadius: 3 }}>
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
        <CalendarDays size={20} color={theme.palette.primary.main} /> Timetable Slot
      </Typography>
      {loading && !effectiveSlot ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.5 }}>
          <CircularProgress size={18} />
          <Typography variant="body2" color="text.secondary">Loading timetable slot...</Typography>
        </Box>
      ) : effectiveSlot ? (() => {
          const matchingTimetableSlot = effectiveSlot
          const isLab = matchingTimetableSlot.slotType === 'lab';
          const effectiveFaculty = matchingTimetableSlot.overrideFacultyName || matchingTimetableSlot.classTeacher;
          const effectiveSubjectName = matchingTimetableSlot.overrideSubjectName || matchingTimetableSlot.subjectName;
          const effectiveSubjectCode = matchingTimetableSlot.overrideSubjectCode || matchingTimetableSlot.subjectCode;

          // Build the grid columns EXACTLY like the Admin Timetable — same
          // slot-definition blueprint, same filter/sort, same labels.
          const gridColumns = slotDefs.length > 0
            ? slotDefs
                .filter((s) => !s.slot_type?.startsWith('lab:'))
                .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
                .map((s) => ({
                  type: (s.is_break ? 'break' : 'slot') as 'break' | 'slot',
                  label: s.period_name,
                  timeRange: `${s.start} - ${s.end}`,
                  slotDefId: s.id,
                  startTime: s.start,
                  endTime: s.end,
                }))
            : FALLBACK_PERIOD_COLUMNS;

          // Same coversColumn rule as the Admin Timetable render plan:
          // slotDefId equality first, then time-range coverage.
          const coversColumn = (col: { slotDefId?: string | number | null; startTime?: string | null; endTime?: string | null }) =>
            (matchingTimetableSlot.slotDefId && col.slotDefId && String(matchingTimetableSlot.slotDefId) === String(col.slotDefId)) ||
            (!!matchingTimetableSlot.startTime && !!col.startTime && !!matchingTimetableSlot.endTime && !!col.endTime &&
              matchingTimetableSlot.startTime <= col.startTime && matchingTimetableSlot.endTime >= col.endTime);

          const colIdx = gridColumns.findIndex((c) => c.type === 'slot' && coversColumn(c));

          // Lab visual span — mirrors the Admin Timetable render-plan rule.
          // A lab owns every contiguous, non-break period column its own
          // start/end times cover. Break columns between owned periods are
          // preserved as their normal vertical BREAK cells, so a 3h lab
          // starting at 09:30 visually covers Period 1 + Period 2 + Period 3
          // (Bio Break stays between Period 2 and Period 3) exactly like the
          // Admin Timetable. Single-period labs keep span 1 and still get the
          // green lab styling.
          const labBlockSpanAt = (startIdx: number): number => {
            let span = 1;
            for (let n = startIdx + 1; n < gridColumns.length; n++) {
              const c = gridColumns[n];
              if (c.type === 'break') break;
              if (!coversColumn(c)) break;
              span++;
            }
            return span;
          };
          const dayShort = { Monday: 'MON', Tuesday: 'TUE', Wednesday: 'WED', Thursday: 'THU', Friday: 'FRI', Saturday: 'SAT' }[matchingTimetableSlot.dayOfWeek] || matchingTimetableSlot.dayOfWeek.substring(0, 3).toUpperCase();
          const headerCellSx = {
            fontWeight: 800,
            bgcolor: alpha(theme.palette.divider, 0.05),
            borderBottom: `2px solid ${theme.palette.divider}`,
            borderRight: `1px solid ${theme.palette.divider}`,
          };

          return (
            <TableContainer
              component={Paper}
              sx={{
                borderRadius: 3,
                overflowX: 'auto',
                border: `1px solid ${theme.palette.divider}`,
                boxShadow: '0 4px 24px rgba(0,0,0,0.03)',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              <Table sx={{ borderCollapse: 'collapse', minWidth: 800 }}>
                <TableHead>
                  <TableRow>
                    <TableCell align="center" sx={{ ...headerCellSx, color: 'text.secondary' }}>
                      DAY / HR
                    </TableCell>
                    {gridColumns.map((col, idx) => (
                      <TableCell key={idx} align="center" sx={{ ...headerCellSx, whiteSpace: 'pre-line' }}>
                        {col.type === 'slot' ? (
                          <Box sx={{ py: 0.5 }}>
                            <Typography
                              variant="caption"
                              sx={{ fontWeight: 800, display: 'block', color: '#14B8A6', mb: 0.5 }}
                            >
                              {col.label}
                            </Typography>
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 800, fontSize: '0.75rem', color: 'text.secondary' }}
                            >
                              {col.timeRange}
                            </Typography>
                          </Box>
                        ) : (
                          <Box sx={{ py: 0.5 }}>
                            <Typography
                              variant="caption"
                              sx={{ fontWeight: 800, display: 'block', color: 'text.secondary', mb: 0.5 }}
                            >
                              {col.label || 'BREAK'}
                            </Typography>
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 800, fontSize: '0.75rem', color: 'text.secondary' }}
                            >
                              {col.timeRange}
                            </Typography>
                          </Box>
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  <TableRow>
                    <TableCell
                      align="center"
                      sx={{
                        fontWeight: 800,
                        bgcolor: alpha(theme.palette.divider, 0.03),
                        borderRight: `2px solid ${theme.palette.divider}`,
                        borderBottom: `1px solid ${theme.palette.divider}`,
                        width: 100,
                        fontSize: '0.85rem',
                        color: 'text.primary',
                      }}
                    >
                      {dayShort}
                    </TableCell>
                    {(() => {
                      // Columns already absorbed by a merged lab cell (mirrors
                      // the Admin render plan's lab-skip entries) — return null
                      // so the row stays aligned with the header.
                      let absorbUntil = -1;
                      return gridColumns.map((col, idx) => {
                        if (col.type === 'break') {
                          return (
                            <TableCell
                              key={idx}
                              align="center"
                              sx={{
                                fontWeight: 800,
                                bgcolor: alpha(theme.palette.divider, 0.04),
                                border: `1px solid ${theme.palette.divider}`,
                                borderTop: 'none',
                                borderBottom: 'none',
                                writingMode: 'vertical-rl',
                                textTransform: 'uppercase',
                                letterSpacing: '0.3em',
                                fontSize: '0.72rem',
                                color: 'text.secondary',
                                verticalAlign: 'middle',
                                height: 75,
                                p: 0,
                                userSelect: 'none',
                              }}
                            >
                              {col.label?.toUpperCase() || 'BREAK'}
                            </TableCell>
                          )
                        }
                        if (idx < absorbUntil) return null

                        if (isLab) {
                          const covered = colIdx >= 0 && coversColumn(col)
                          if (!covered) {
                            return (
                              <TableCell
                                key={idx}
                                align="center"
                                sx={{
                                  borderRight: `1px solid ${theme.palette.divider}`,
                                  borderBottom: `1px solid ${theme.palette.divider}`,
                                  p: 1.5,
                                  height: 75,
                                  bgcolor: 'transparent',
                                }}
                              />
                            )
                          }
                          // Each contiguous non-break run of covered periods gets
                          // its own green merged cell; break columns in between
                          // stay as BREAK cells — same as the Admin Timetable.
                          const span = labBlockSpanAt(idx)
                          const isLabGroup = span > 1
                          if (isLabGroup) absorbUntil = idx + span
                          // Same exception as the Faculty Timetable: a lab starting
                          // in Period 3 gets no blue/teal left accent border.
                          const labStartsAtPeriod3 = Number((gridColumns[idx].label || '').match(/\d+/)?.[0]) === 3
                          return (
                            <TableCell
                              key={idx}
                              colSpan={span}
                              align="center"
                              sx={{
                                borderRight: `1px solid ${theme.palette.divider}`,
                                borderBottom: `1px solid ${theme.palette.divider}`,
                                p: 1.5,
                                height: 75,
                                bgcolor: isDark ? alpha('#84cc16', 0.2) : alpha('#84cc16', 0.18),
                                border: `1px solid ${isDark ? alpha('#84cc16', 0.35) : '#84cc16'}`,
                                ...(labStartsAtPeriod3 ? {} : { borderLeft: `3px solid ${theme.palette.primary.main}` }),
                                borderRadius: 0,
                              }}
                            >
<TimetableSlotCell
                                subjectName={effectiveSubjectName || ''}
                                subjectCode={effectiveSubjectCode || ''}
                                faculty={effectiveFaculty}
                                room={matchingTimetableSlot.room ?? undefined}
                                isLab={isLab}
                                isLabGroup={isLabGroup}
                                dbShortName={matchingTimetableSlot.shortName ?? undefined}
                                hidePill
                              />
                            </TableCell>
                          )
                        }

                        const isMatch = idx === colIdx
                        return (
                          <TableCell
                            key={idx}
                            align="center"
                            sx={{
                              borderRight: `1px solid ${theme.palette.divider}`,
                              borderBottom: `1px solid ${theme.palette.divider}`,
                              p: 1.5,
                              height: 75,
                              bgcolor: isMatch ? alpha(theme.palette.primary.main, 0.07) : 'transparent',
                              ...(isMatch && { borderLeft: `3px solid ${theme.palette.primary.main}` }),
                            }}
                          >
                            {isMatch && (
                              <TimetableSlotCell
                                subjectName={effectiveSubjectName || ''}
                                subjectCode={effectiveSubjectCode || ''}
                                faculty={effectiveFaculty}
                                room={matchingTimetableSlot.room ?? undefined}
                                isLab={isLab}
                                isLabGroup={false}
                                dbShortName={matchingTimetableSlot.shortName ?? undefined}
                                hidePill
                              />
                            )}
                          </TableCell>
                        )
                      })
                    })()}
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          );
        })() : (
        <Box sx={{ py: 1 }}>
          <Typography variant="body2" color="text.secondary">
            No timetable slot found for this session.
          </Typography>
        </Box>
      )}
    </Card>
  )
}