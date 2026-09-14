import { GREEN, AMBER, RED } from './config'
import type { SectionSummary } from './types'

// ─── REPORT ID ───────────────────────────────────────────────────────────────
export function generateReportId(dateStr: string, filter: string, deptCode = 'AIML'): string {
  const d = dateStr.replace(/-/g, '').slice(0, 8)
  const filterCode = filter === 'active' ? 'A' : filter === 'detained' ? 'D' : 'ALL'
  const hash = Math.random().toString(36).substring(2, 8).toUpperCase()
  return `ATT-${deptCode}-${d}-${filterCode}-${hash}`
}

// ─── DATE FORMATTING ─────────────────────────────────────────────────────────
export const formatDateShort = (dateStr: string): string => {
  if (!dateStr) return '\u2014'
  const d = new Date(dateStr.includes('T') ? dateStr : dateStr + 'T00:00:00')
  if (isNaN(d.getTime())) return dateStr
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}-${month}-${year}`
}

export const formatDateLong = (dateStr: string): string => {
  if (!dateStr) return '\u2014'
  const d = new Date(dateStr.includes('T') ? dateStr : dateStr + 'T00:00:00')
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
}

export const formatTimestamp = (): string => {
  const d = new Date()
  const datePart = d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  const timePart = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
  return `${datePart}, ${timePart} IST`
}

// ─── SECTION FORMATTING ──────────────────────────────────────────────────────
export const getShortSectionName = (name: string): string => {
  if (!name) return ''
  const stripped = name.replace(/_\d{4}$/, '')
  const m = stripped.match(/([A-Z][A-Z0-9-]+)\s+(\d+)([A-E])$/i)
  if (m) return `${m[1]} ${m[2]}-${m[3].toUpperCase()}`
  const m2 = stripped.match(/([A-Z][A-Z0-9_-]+)[_-]([A-E])$/i)
  if (m2) return `${m2[1]} ${m2[2].toUpperCase()}`
  return name
}

export const isNotRecorded = (sec: SectionSummary): boolean =>
  sec.sessions_count === 0 && sec.present === 0 && sec.absent === 0

export const getPctColor = (pct: number): [number, number, number] => {
  if (pct >= 75) return GREEN
  if (pct >= 65) return AMBER
  return RED
}

export const filterLabel = (f: string): string => {
  switch (f) {
    case 'active':
      return 'Regular Active Students'
    case 'detained':
      return 'Detained / Condonation Cohort'
    default:
      return 'All Enrolled Students'
  }
}

// ─── ASSET LOADER WITH MEMORY CACHE ──────────────────────────────────────────
const assetCache: Record<string, string> = {}

export async function fetchAssetAsBase64(url: string): Promise<string> {
  if (assetCache[url]) {
    return assetCache[url]
  }
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`)
    const blob = await res.blob()
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
    assetCache[url] = base64
    return base64
  } catch (err) {
    console.warn('[PDF] Failed to load asset as base64:', url, err)
    return ''
  }
}
