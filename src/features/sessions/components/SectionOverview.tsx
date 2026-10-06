import React, { useState, useRef, useEffect } from 'react'
import {
  Box, Typography, Card, Stack, Chip, CircularProgress, Alert,
  LinearProgress, Tabs, Tab, alpha, useTheme, Button, Divider,
  IconButton, Tooltip,
} from '@mui/material'
import { BarChart3, Users, ArrowRight, Copy, Check } from 'lucide-react'
import {
  getSectionColor,
  getPctColor,
  shortSectionName,
  type SectionOverviewGroup,
  type SectionOverviewDetail,
  type SectionOverviewFooterStat,
  type SectionOverviewSection,
} from './sectionOverviewUtils'

// ─────────────────────────────────────────────────────────────────────────────
// Shared "Sections Overview" card.
//
// This is the EXACT Section Overview implementation from the Admin Attendance
// page (src/features/sessions/pages/AdminAttendance.tsx). Admin Attendance and
// Faculty Attendance both render this component so they can never diverge; each
// page only supplies its own (filtered) data through the props below.
// ─────────────────────────────────────────────────────────────────────────────

interface SectionOverviewProps {
  sections: SectionOverviewSection[]
  sectionsByYear: SectionOverviewGroup[]
  selectedSectionId: string | null
  hoveredSectionId: string | null
  onSectionHover: (sectionId: string | null) => void
  onSectionClick: (sectionId: string) => void
  onNavigateSectionClass: (sectionId: string) => void
  detail: SectionOverviewDetail | null
  presetLabel: string
  detailLoading: boolean
  rosterTab: 'present' | 'absent'
  onRosterTabChange: (tab: 'present' | 'absent') => void
  rollToStudentId: Map<string, string>
  onViewClass: (sectionId: string) => void
  loading?: boolean
  emptyMessage?: string
  detailError?: boolean
  noDateRange?: boolean
  showSessions?: boolean
  onOpenStudent?: (studentId: string) => void
  headerExtra?: React.ReactNode
  headerBelow?: React.ReactNode
  footerStats?: SectionOverviewFooterStat[] | null
  presentBySection?: Map<string, number>
  /** When true, roster pills display only the last 2 characters of each roll
   * number (the full roll stays the key / click target). Default false. */
  showShortRolls?: boolean
  /** Optional handler for the single copy button shown beside "View class →";
   * copies attendance for the currently selected section/date. */
  onCopy?: () => void | boolean | Promise<void | boolean>
  /** Optional clickable date chips shown beside the selected section's name.
   * When provided, they replace the single presetLabel chip (used by pages that
   * let users switch between an exact selected date at a time). */
  sectionDateChips?: { key: string; label: string; active: boolean; onClick: () => void }[]
  /** Opt-in per-section attendance % for the selected period. `null` means the
   * section recorded no session in the period ("No session" tag instead of a
   * bar). When omitted the small cards render exactly as before (Admin).
   * Fault-tolerant: a section absent from the map renders nothing extra. */
  sectionPctBySection?: Map<string, number | null>
  /** Opt-in: when true and NO section is locked, the detail panel below the
   * cards temporarily follows the hovered section (same rendering as a click).
   * A locked selection always wins over hover. Default false — Admin renders
   * exactly as before. */
  enableHoverDetail?: boolean
  /** Detail summary for the currently hovered section, shown in the SAME detail
   * panel when `enableHoverDetail` is set and nothing is selected. */
  hoverDetail?: SectionOverviewDetail | null
}

// Tiny progress line under a section card: shows the attendance % for the
// selected period (colored by getPctColor), or an amber "No session" tag when
// that section recorded no session in the period. Returns null (renders
// nothing) when the section has no entry in the opt-in map.
const renderSectionPctLine = (pctMap: Map<string, number | null>, sectionId: string) => {
  const pct = pctMap.get(sectionId)
  if (pct === undefined) return null
  if (pct === null) {
    return (
      <Box sx={{ ml: '13px', mt: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#f59e0b', flexShrink: 0 }} />
        <Typography variant="caption" sx={{ fontSize: '0.6rem', fontWeight: 700, color: '#f59e0b' }}>
          No session
        </Typography>
      </Box>
    )
  }
  const barColor = getPctColor(Math.min(Math.round(pct), 100))
  return (
    <Box sx={{ ml: '13px', mt: 0.75, display: 'flex', alignItems: 'center', gap: 0.75 }}>
      <Box
        sx={{
          flex: 1,
          height: 4,
          borderRadius: 2,
          bgcolor: alpha(barColor, 0.14),
          overflow: 'hidden',
        }}
      >
        <Box sx={{ width: `${Math.min(pct, 100)}%`, height: '100%', borderRadius: 2, bgcolor: barColor }} />
      </Box>
      <Typography variant="caption" sx={{ fontSize: '0.62rem', fontWeight: 700, color: barColor, minWidth: '2.4em', textAlign: 'right' }}>
        {Math.round(pct)}%
      </Typography>
    </Box>
  )
}

export const SectionOverview: React.FC<SectionOverviewProps> = ({
  sections,
  sectionsByYear,
  selectedSectionId,
  hoveredSectionId,
  onSectionHover,
  onSectionClick,
  onNavigateSectionClass,
  detail,
  presetLabel,
  detailLoading,
  rosterTab,
  onRosterTabChange,
  rollToStudentId,
  onViewClass,
  loading = false,
  emptyMessage = 'No sections configured',
  detailError = false,
  noDateRange = false,
  showSessions = true,
  onOpenStudent,
  headerExtra,
  headerBelow,
  footerStats,
  presentBySection,
  onCopy,
  sectionDateChips,
  sectionPctBySection,
  enableHoverDetail = false,
  hoverDetail,
}) => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    if (!onCopy) return
    try {
      const res = await onCopy()
      if (res !== false) {
        setCopied(true)
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
        copyTimerRef.current = setTimeout(() => {
          setCopied(false)
        }, 2000)
      }
    } catch {
      // copy failed
    }
  }

  const sectionCount = sections.length

  // The detail panel drives off the LOCKED section when one is selected; only
  // when nothing is locked (opt-in) does the hovered section take the wheel.
  // A locked selection therefore always wins over hover.
  const activeSectionId = selectedSectionId ?? (enableHoverDetail ? hoveredSectionId : null)
  const activeDetail = selectedSectionId ? detail : (enableHoverDetail ? hoverDetail : null)
  const showDetail = Boolean(activeSectionId && activeDetail)

  return (
    <Card
      sx={{
        borderRadius: 2.5,
        boxShadow: 'none',
        border: '1px solid',
        borderColor: selectedSectionId ? brandTeal : border,
        bgcolor: isDark ? '#121212' : '#ffffff',
        transition: 'border-color 0.2s ease',
      }}
    >
      {/* Card header */}
      <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
            Sections Overview
          </Typography>
          <Chip
            label={`${sectionCount} sections`}
            size="small"
            sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha('#6366f1', 0.12), color: '#6366f1', border: 'none' }}
          />
        </Box>
        {headerExtra}
      </Box>

      {headerBelow}

      {/* Section cards grid + detail panel share ONE onMouseLeave wrapper so
          moving the pointer from a card into the detail panel below never
          fires onSectionHover(null) and never causes the flicker / collapse
          loop. The handler is a no-op when enableHoverDetail is false (Admin
          path) — behaviour is identical to before for Admin. */}
      <Box onMouseLeave={() => enableHoverDetail && onSectionHover(null)}>
        <Box sx={{ p: 2 }}>
          {loading && sections.length === 0 ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} /></Box>
          ) : sections.length === 0 ? (
            <Stack spacing={1.5} alignItems="center" sx={{ py: 6 }}>
              <Box sx={{ width: 48, height: 48, borderRadius: 2, bgcolor: alpha('#71717a', 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Users size={24} color="#71717a" />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>
                {emptyMessage}
              </Typography>
            </Stack>
          ) : (
            <Stack spacing={2.5}>
              {sectionsByYear.map(({ year, label, sections: yearSections }) => (
                <Box key={year}>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'text.secondary', mb: 1, display: 'block' }}>
                    {label}
                  </Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 1 }}>
                    {yearSections.map((section) => {
                      const sectionColor = getSectionColor(section.id)
                      const isHovered = hoveredSectionId === section.id
                      const isSelected = selectedSectionId === section.id
                      const isActive = isHovered || isSelected

                      return (
                        <Box
                          key={section.id}
                          onMouseEnter={() => onSectionHover(section.id)}
                          onClick={() => onSectionClick(section.id)}
                          sx={{
                            p: 1,
                            borderRadius: 2,
                            bgcolor: isActive ? alpha(sectionColor, 0.06) : (isDark ? '#18181b' : '#fafafa'),
                            border: '1px solid',
                            borderColor: isActive ? sectionColor : border,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            '&:hover': { transform: 'translateY(-1px)', boxShadow: `0 4px 12px ${alpha(sectionColor, 0.2)}` },
                          }}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                              <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: sectionColor, flexShrink: 0 }} />
                              <Typography sx={{ fontWeight: 700, fontSize: '0.82rem', color: 'text.primary', lineHeight: 1.2 }}>
                                {shortSectionName(section.name)}
                              </Typography>
                            </Box>
                            <Box
                              onClick={(e) => { e.stopPropagation(); onNavigateSectionClass(section.id) }}
                              sx={{
                                width: 20, height: 20, borderRadius: 1,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: 'text.secondary',
                                transition: 'all 0.15s',
                                '&:hover': { bgcolor: alpha(sectionColor, 0.15) },
                              }}
                            >
                              <ArrowRight size={12} />
                            </Box>
                          </Box>

                          <Typography variant="caption" sx={{ fontSize: '0.66rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25, ml: '13px' }}>
                            <Users size={9} />
                            {presentBySection?.has(section.id)
                              ? `${presentBySection.get(section.id)}/${section.student_count}`
                              : section.student_count}
                          </Typography>

                          {sectionPctBySection && renderSectionPctLine(sectionPctBySection, section.id)}
                        </Box>
                      )
                    })}
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </Box>

        {/* ── Selected section detail panel ─────────────────── */}
        {showDetail && activeSectionId && activeDetail && (
          <Box
            sx={{
              borderTop: '1px solid', borderColor: alpha(brandTeal, 0.25),
              bgcolor: isDark ? alpha(brandTeal, 0.04) : alpha(brandTeal, 0.02),
              p: 2.5,
            }}
          >
          {(() => {
            const sectionColor = getSectionColor(activeSectionId)
            const { sectionLabel, presentCount, absentCount, studentsCount, sessionsCount, pct, roster } = activeDetail
            const accounted = presentCount + absentCount
            const rosterList = rosterTab === 'present' ? roster.present : roster.absent

            return (
              <>
                {/* Detail header */}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: sectionColor }} />
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: sectionColor }}>
                      {shortSectionName(sectionLabel)}
                    </Typography>
                    {sectionDateChips && sectionDateChips.length > 0 ? (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75 }}>
                        {sectionDateChips.map((chip) => (
                          <Chip
                            key={chip.key}
                            label={chip.label}
                            size="small"
                            onClick={chip.onClick}
                            sx={{
                              height: 25,
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              bgcolor: chip.active ? alpha(sectionColor, 0.18) : alpha(sectionColor, 0.08),
                              color: chip.active ? sectionColor : 'text.secondary',
                              border: `1px solid ${chip.active ? sectionColor : alpha(sectionColor, 0.25)}`,
                              '&:hover': { bgcolor: alpha(sectionColor, 0.16) },
                              '& .MuiChip-label': { px: 1.2 },
                            }}
                          />
                        ))}
                      </Box>
                    ) : (
                      <Chip
                        label={presetLabel}
                        size="small"
                        sx={{ height: 18, fontSize: '0.65rem', fontWeight: 600, bgcolor: alpha(sectionColor, 0.1), color: sectionColor, border: 'none' }}
                      />
                    )}
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {typeof onCopy === 'function' && (
                      <Tooltip title={copied ? 'Copied!' : 'Copy attendance summary'} arrow>
                        <IconButton
                          size="small"
                          aria-label={copied ? 'Copied attendance summary' : `Copy ${shortSectionName(sectionLabel)} attendance`}
                          onClick={handleCopy}
                          sx={{
                            width: 28, height: 28,
                            color: copied ? '#16a34a' : 'text.disabled',
                            '&:hover': { bgcolor: alpha(copied ? '#16a34a' : sectionColor, 0.14), color: copied ? '#16a34a' : sectionColor },
                            '& .MuiSvgIcon-fontSizeSmall': { fontSize: 16 },
                          }}
                        >
                          {copied ? <Check size={16} color="#16a34a" /> : <Copy size={16} />}
                        </IconButton>
                      </Tooltip>
                    )}
                    <Button
                      size="small" variant="text"
                      onClick={() => onViewClass(activeSectionId)}
                      sx={{ textTransform: 'none', fontWeight: 700, color: sectionColor, fontSize: '0.78rem' }}
                    >
                      View class →
                    </Button>
                  </Box>
                </Box>

                {detailError ? (
                  <Alert severity="error" sx={{ borderRadius: 2 }}>
                    Failed to load attendance for {shortSectionName(sectionLabel)}.
                  </Alert>
                ) : noDateRange ? (
                  <Alert severity="info" sx={{ borderRadius: 2 }}>
                    Select a date range to view attendance for {shortSectionName(sectionLabel)}.
                  </Alert>
                ) : detailLoading ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress size={26} />
                  </Box>
                ) : (
                  <>
                    {accounted === 0 && (
                      <Box
                        sx={{
                          mb: 2, px: 1.5, py: 1.25, borderRadius: 2,
                          display: 'flex', alignItems: 'center', gap: 1.5,
                          bgcolor: alpha('#f59e0b', 0.08), border: '1px solid', borderColor: alpha('#f59e0b', 0.25),
                        }}
                      >
                        <BarChart3 size={18} color="#f59e0b" />
                        <Typography variant="body2" color="text.secondary">
                          No attendance recorded for <strong>{shortSectionName(sectionLabel)}</strong> in the selected period.
                        </Typography>
                      </Box>
                    )}
                    {/* Stats row */}
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2 }}>
                      {[
                        { label: 'Students', value: studentsCount, color: 'text.primary' },
                        { label: 'Present', value: presentCount, color: '#10b981' },
                        { label: 'Absent', value: absentCount, color: '#ef4444' },
                        ...(showSessions ? [{ label: 'Sessions', value: sessionsCount, color: '#6366f1' }] : []),
                      ].map((item) => (
                        <Box key={item.label} sx={{ minWidth: 64 }}>
                          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', fontSize: '0.7rem' }}>
                            {item.label}
                          </Typography>
                          <Typography variant="h6" sx={{ fontWeight: 800, color: item.color, lineHeight: 1.1, fontSize: '1.2rem' }}>
                            {item.value}
                          </Typography>
                        </Box>
                      ))}
                    </Box>

                    {/* Progress bar — real present-vs-absent rate */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(Math.round(pct), 100)}
                        sx={{
                          flex: 1, height: 8, borderRadius: 4,
                          bgcolor: alpha(getPctColor(pct), 0.15),
                          '& .MuiLinearProgress-bar': { bgcolor: getPctColor(pct), borderRadius: 4 },
                        }}
                      />
                      <Typography variant="body2" sx={{ fontWeight: 800, color: getPctColor(pct), minWidth: 40, textAlign: 'right' }}>
                        {Math.round(pct)}%
                      </Typography>
                    </Box>

                    {/* Present / Absent rosters */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                      <Tabs
                        value={rosterTab}
                        onChange={(_, v) => onRosterTabChange(v as 'present' | 'absent')}
                        TabIndicatorProps={{ style: { backgroundColor: rosterTab === 'present' ? '#10b981' : '#ef4444', height: 2 } }}
                        sx={{ minHeight: 32, '& .MuiTab-root': { minHeight: 32, fontSize: '0.72rem', fontWeight: 700, textTransform: 'none' } }}
                      >
                        <Tab value="present" label={`Present (${roster.present.length})`} sx={{ color: rosterTab === 'present' ? '#10b981 !important' : 'text.disabled', px: 0, mr: 2 }} />
                        <Tab value="absent" label={`Absent (${roster.absent.length})`} sx={{ color: rosterTab === 'absent' ? '#ef4444 !important' : 'text.disabled', px: 0 }} />
                      </Tabs>
                    </Box>

                    {rosterList.length === 0 ? (
                      <Typography variant="caption" color="text.disabled" sx={{ display: 'block', py: 2, textAlign: 'center' }}>
                        No {rosterTab} students in this period.
                      </Typography>
                    ) : (
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 1 }}>
                        {rosterList.map((roll) => {
                          const isPresent = rosterTab === 'present'
                          const studentId = rollToStudentId.get(roll.trim().toUpperCase())
                          const clickable = Boolean(studentId && onOpenStudent)
                          const isLateral = roll.toUpperCase().includes('N35')
                          const digits = roll.slice(-2)
                          const display = isLateral ? `Le-${digits}` : digits
                          return (
                            <Box
                              key={roll}
                              onClick={clickable ? () => onOpenStudent!(studentId!) : undefined}
                              sx={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                p: 1,
                                borderRadius: 2,
                                cursor: clickable ? 'pointer' : 'default',
                                border: '1px solid',
                                borderColor: isPresent ? 'success.light' : 'error.light',
                                bgcolor: isPresent ? 'success.50' : 'error.50',
                                transition: 'all 0.15s ease',
                                '&:hover': {
                                  transform: 'translateY(-2px)',
                                  boxShadow: 2,
                                  borderColor: isPresent ? 'success.main' : 'error.main',
                                },
                              }}
                            >
                              <Typography
                                variant="h6"
                                sx={{
                                  fontWeight: 700,
                                  color: isPresent ? 'success.main' : 'error.main',
                                  lineHeight: 1,
                                }}
                              >
                                {display}
                              </Typography>
                              <Typography
                                variant="caption"
                                sx={{
                                  mt: 0.5,
                                  color: 'text.secondary',
                                  textAlign: 'center',
                                  lineHeight: 1.2,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  maxWidth: '100%',
                                }}
                              >
                                {roll}
                              </Typography>
                            </Box>
                          )
                        })}
                      </Box>
                    )}
                  </>
                )}
              </>
            )
          })()}
          </Box>
        )}
      </Box>

      {/* Overall summary footer (hidden whenever a detail panel is active) */}
      {!showDetail && footerStats && footerStats.length > 0 && (
        <>
          <Divider />
          <Box sx={{ px: 2.5, py: 2, display: 'flex', flexWrap: 'wrap', gap: 3 }}>
            {footerStats.map((item) => (
              <Box key={item.label}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', fontSize: '0.7rem' }}>{item.label}</Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: item.color, lineHeight: 1.2 }}>{item.value}</Typography>
              </Box>
            ))}
          </Box>
        </>
      )}
    </Card>
  )
}

export default SectionOverview
