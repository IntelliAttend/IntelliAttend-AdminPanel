import React, { useMemo, useState } from 'react'
import {
  Box, Typography, Card, Stack, Chip, alpha, IconButton, Tooltip, Dialog, Button,
} from '@mui/material'
import { Calendar, CircleDot, Clock, Users, ArrowRight } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { useNavigate } from 'react-router-dom'
import { formatDateShortIN } from '@shared/utils/date'
import type { DayViewResponse, DayViewSession } from '../hooks/useApi'

const SECTION_COLORS = [
  '#0d9488', '#6366f1', '#f59e0b', '#ef4444', '#ec4899',
  '#8b5cf6', '#0ea5e9', '#10b981', '#f97316', '#14b8a6',
  '#a855f7', '#e11d48', '#0284c7', '#84cc16', '#d946ef',
]

function getSectionColor(sectionId: string): string {
  let hash = 0
  for (let i = 0; i < sectionId.length; i++) {
    hash = sectionId.charCodeAt(i) + ((hash << 5) - hash)
  }
  return SECTION_COLORS[Math.abs(hash) % SECTION_COLORS.length]
}

function getAttendanceColor(pct: number) {
  if (pct >= 85) return '#10b981'
  if (pct >= 75) return '#f59e0b'
  return '#ef4444'
}

function shortSectionName(name: string) {
  const parts = name.split('_')
  const last = parts[parts.length - 1] || name
  const num = parts.find((p) => /^\d+$/.test(p)) || ''
  return num ? `${num}${last}` : last
}

function toLocalDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const formatScheduledTime = (slotTime?: string | null) => {
  if (!slotTime) return ''
  const parts = slotTime.split(':')
  if (parts.length < 2) return slotTime
  let hours = parseInt(parts[0], 10)
  const minutes = parts[1]
  const ampm = hours >= 12 ? 'PM' : 'AM'
  hours = hours % 12 || 12
  return `${hours}:${minutes} ${ampm}`
}

interface Props {
  date: string | null
  onDateChange: (date: string | null) => void
  dayView: DayViewResponse | undefined
  loading: boolean
  sections?: { id: string; name: string }[]
  facultyMap?: Map<string, string>
  basePath?: string
}

/**
 * Shared engine-powered day view panel, used by EVERY role dashboard.
 *
 * It consumes the exact same AttendanceViewEngine payload the admin dashboard
 * uses (`day-view` with sections overview + full session list + counts). Only
 * the data source changes per role (admin / principal / hod endpoint); the
 * representation — Sections Overview grid + Sessions list for the viewed date —
 * is identical everywhere.
 */
const DayViewPanel: React.FC<Props> = ({ date, onDateChange, dayView, loading, sections, facultyMap, basePath = '/dashboard/academic' }) => {
  const navigate = useNavigate()
  const isDark = false
  const brandTeal = '#0d9488'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const border = isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0'

  const [dateDialogOpen, setDateDialogOpen] = useState(false)

  const sectionById = useMemo(() => {
    const map = new Map<string, string>()
    for (const s of sections ?? []) map.set(s.id, s.name)
    return map
  }, [sections])

  const sessions = dayView?.sessions ?? []
  const counts = dayView?.counts ?? { total: 0, conducted: 0, active: 0 }

  const sessionsBySection = useMemo(() => {
    const map = new Map<string, DayViewSession[]>()
    for (const s of sessions) {
      const sid = s.section_id || 'unknown'
      if (!map.has(sid)) map.set(sid, [])
      map.get(sid)!.push(s)
    }
    return map
  }, [sessions])

  // Sections that have at least one session on the viewed date (either recorded
  // or live). Sections with no session at all still show in the overview grid
  // (NA), but are excluded from the session list grouping.
  const sectionIdsWithSessions = useMemo(() => Array.from(sessionsBySection.keys()), [sessionsBySection])

  return (
    <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
      <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CircleDot size={14} color={brandTeal} />
          <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
            Sections Overview
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {date && (
            <Chip
              label={formatDateShortIN(date) || date}
              size="small"
              onDelete={() => onDateChange(null)}
              sx={{
                height: 24,
                fontSize: '0.7rem',
                fontWeight: 700,
                bgcolor: alpha(brandTeal, 0.12),
                color: brandTeal,
                border: 'none',
                '& .MuiChip-deleteIcon': { color: brandTeal, width: 14, height: 14 },
              }}
            />
          )}
          <Tooltip title="Select date">
            <IconButton aria-label="Select date"
              size="small"
              onClick={() => {
                setDateDialogOpen(true)
              }}
              sx={{ width: 28, height: 28, borderRadius: 1.5, color: date ? brandTeal : 'text.secondary', bgcolor: date ? alpha(brandTeal, 0.1) : 'transparent' }}
            >
              <Calendar size={15} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      <Box sx={{ p: 2, flexGrow: 1 }}>
        {loading ? (
          <Stack spacing={1.25}>
            {[1, 2, 3].map((i) => (
              <Box key={i} sx={{ p: 1.5, borderRadius: 2, bgcolor: isDark ? '#18181b' : '#fafafa', border: '1px solid', borderColor: border }}>
                <Box sx={{ width: '60%', height: 12, borderRadius: 1, bgcolor: alpha('#71717a', 0.12), mb: 0.5 }} />
                <Box sx={{ width: '40%', height: 10, borderRadius: 1, bgcolor: alpha('#71717a', 0.08) }} />
              </Box>
            ))}
          </Stack>
        ) : (
          <Stack spacing={2.5}>
            {/* Sessions badge */}
            {counts.total > 0 && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                <Chip
                  label={`${counts.conducted} Conducted / ${counts.total} Total`}
                  size="small"
                  sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha('#10b981', 0.12), color: '#10b981', border: 'none' }}
                />
                {counts.active > 0 && (
                  <Chip
                    label={`${counts.active} live`}
                    size="small"
                    icon={<CircleDot style={{ width: 8, height: 8 }} />}
                    sx={{ height: 18, fontSize: '0.62rem', fontWeight: 600, bgcolor: alpha('#10b981', 0.12), color: '#10b981', border: 'none', '& .MuiChip-icon': { color: 'inherit' } }}
                  />
                )}
              </Box>
            )}

            {/* Sections overview grid */}
            {(!dayView || dayView.sections.length === 0) ? (
              <Stack spacing={1.5} alignItems="center" sx={{ py: 5 }}>
                <Users size={24} color="#71717a" />
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>
                  No sections available
                </Typography>
              </Stack>
            ) : (
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 1 }}>
                {dayView.sections.map((sec) => {
                  const color = getSectionColor(sec.section_id)
                  const recorded = sec.recorded && sec.total_students > 0
                  const scheduled = !recorded && !!sec.scheduled
                  const pct = recorded ? Math.round(sec.percentage) : 0
                  const atColor = getAttendanceColor(pct)
                  return (
                    <Box key={sec.section_id} sx={{ p: 1, borderRadius: 2, bgcolor: isDark ? '#18181b' : '#fafafa', border: '1px solid', borderColor: border }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.82rem', color: color, lineHeight: 1.2 }}>
                        {shortSectionName(sec.section_name)}
                      </Typography>
                      {recorded ? (
                        <Box sx={{ mt: 0.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Typography variant="caption" sx={{ fontSize: '0.62rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <Users size={9} />
                            {sec.present}/{sec.total_students}
                          </Typography>
                          <Typography variant="caption" sx={{ fontSize: '0.62rem', color: atColor, fontWeight: 700 }}>
                            {pct}%
                          </Typography>
                        </Box>
                      ) : scheduled ? (
                        <Box sx={{ mt: 0.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Typography variant="caption" sx={{ fontSize: '0.62rem', color: 'text.secondary' }}>0/0</Typography>
                          <Typography variant="caption" sx={{ fontSize: '0.62rem', color: '#f59e0b', fontWeight: 700 }}>Sched</Typography>
                        </Box>
                      ) : (
                        <Box sx={{ mt: 0.5 }}>
                          <Typography variant="caption" sx={{ fontSize: '0.62rem', color: 'text.secondary' }}>NA</Typography>
                        </Box>
                      )}
                    </Box>
                  )
                })}
              </Box>
            )}

            {/* Session list for the viewed date */}
            {sectionIdsWithSessions.length === 0 ? (
              <Stack spacing={1.5} alignItems="center" sx={{ py: 4 }}>
                <Clock size={24} color="#71717a" />
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>
                  No sessions on this date
                </Typography>
              </Stack>
            ) : (
              <Stack spacing={2}>
                {sectionIdsWithSessions.map((sid) => {
                  const sess = sessionsBySection.get(sid)!
                  const color = getSectionColor(sid)
                  const label = shortSectionName(sectionById.get(sid) || sid)
                  return (
                    <Box key={sid}>
                      <Box sx={{ mb: 0.75, px: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
                        <Typography variant="caption" sx={{ fontSize: '0.68rem', fontWeight: 700, color: color, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          {label}
                        </Typography>
                        <Chip
                          label={sess.length}
                          size="small"
                          sx={{ height: 16, fontSize: '0.6rem', fontWeight: 600, minWidth: 20, bgcolor: alpha(color, 0.12), color, border: 'none' }}
                        />
                      </Box>
                      <Stack spacing={0.75}>
                        {sess.map((s) => (
                          <Box
                            key={s.id}
                            onClick={() => navigate(`${basePath}/sessions/${s.id}`)}
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 1.5,
                              p: 1.25,
                              px: 1.5,
                              borderRadius: 2,
                              bgcolor: isDark ? '#18181b' : '#fafafa',
                              border: '1px solid',
                              borderLeft: `3px solid ${color}`,
                              borderColor: border,
                              cursor: 'pointer',
                              '&:hover': { borderColor: color, bgcolor: isDark ? '#202024' : '#f1f5f9', transform: 'translateX(2px)' },
                            }}
                          >
                            <Box sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: alpha(color, 0.12), color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.78rem', flexShrink: 0 }}>
                              {s.subject_name?.[0] || 'S'}
                            </Box>
                            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                              <Typography variant="body2" noWrap sx={{ fontWeight: 500, fontSize: '0.82rem', color: 'text.primary' }}>
                                {s.subject_name || 'Session'}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                {s.course_code && <span>{s.course_code}</span>}
                                {s.faculty_id && facultyMap?.get(s.faculty_id) && <span> · {facultyMap.get(s.faculty_id)}</span>}
                                {formatScheduledTime(s.slot_start_time) && (
                                  <span style={{ fontWeight: 500 }}> {formatScheduledTime(s.slot_start_time)}</span>
                                )}
                              </Typography>
                            </Box>
                            <Chip
                              label={s.conducted ? `${s.present_count ?? 0}/${(s.present_count ?? 0) + (s.absent_count ?? 0)}` : ((s.status || '').toLowerCase() === 'scheduled' ? 'scheduled' : 'pending')}
                              size="small"
                              sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: s.conducted ? alpha('#10b981', 0.12) : alpha('#f59e0b', 0.12), color: s.conducted ? '#10b981' : '#f59e0b', border: 'none', flexShrink: 0 }}
                            />
                            <ArrowRight size={12} color="#71717a" style={{ flexShrink: 0 }} />
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  )
                })}
              </Stack>
            )}
          </Stack>
        )}
      </Box>

      <Dialog
        open={dateDialogOpen}
        onClose={() => setDateDialogOpen(false)}
        maxWidth="xs"
        PaperProps={{ sx: { borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden' } }}
      >
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Select Date</Typography>
          <Button size="small" onClick={() => { onDateChange(null); setDateDialogOpen(false) }} sx={{ textTransform: 'none', color: brandTeal, fontWeight: 600 }}>
            Today
          </Button>
        </Box>
        <DayPicker
          mode="single"
          selected={date ? new Date(`${date}T00:00:00`) : undefined}
          onSelect={(d) => {
            if (d) onDateChange(toLocalDate(d))
            setDateDialogOpen(false)
          }}
          disabled={{ after: new Date() }}
        />
      </Dialog>
    </Card>
  )
}

export default DayViewPanel