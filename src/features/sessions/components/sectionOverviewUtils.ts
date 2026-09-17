import type React from 'react'

// ─────────────────────────────────────────────────────────────────────────────
// Non-component exports for the shared Sections Overview card. Kept in a
// separate module so the component file only exports components (react-refresh).
// Extracted verbatim from the Admin Attendance page.
// ─────────────────────────────────────────────────────────────────────────────

export const SECTION_COLORS = [
  '#0d9488', '#6366f1', '#f59e0b', '#ef4444', '#ec4899',
  '#8b5cf6', '#0ea5e9', '#10b981', '#f97316', '#14b8a6',
  '#a855f7', '#e11d48', '#0284c7', '#84cc16', '#d946ef',
]

export function getSectionColor(sectionId: string): string {
  let hash = 0
  for (let i = 0; i < sectionId.length; i++) {
    hash = sectionId.charCodeAt(i) + ((hash << 5) - hash)
  }
  return SECTION_COLORS[Math.abs(hash) % SECTION_COLORS.length]
}

export function shortSectionName(name: string) {
  const parts = name.split('_')
  const last = parts[parts.length - 1] || name
  const num = parts.find((p) => /^\d+$/.test(p)) || ''
  return num ? `${num}${last}` : last
}

export function getPctColor(pct: number) {
  if (pct >= 85) return '#10b981'
  if (pct >= 75) return '#f59e0b'
  return '#ef4444'
}

export interface SectionOverviewSection {
  id: string
  name: string
  academic_year: string | number
  student_count: number
}

export interface SectionOverviewGroup {
  year: number
  label: string
  sections: SectionOverviewSection[]
}

export interface SectionOverviewRoster {
  present: string[]
  absent: string[]
}

export interface SectionOverviewDetail {
  sectionLabel: string
  presentCount: number
  absentCount: number
  studentsCount: number
  sessionsCount: number
  pct: number
  roster: SectionOverviewRoster
}

export interface SectionOverviewFooterStat {
  label: string
  value: React.ReactNode
  color: string
}
