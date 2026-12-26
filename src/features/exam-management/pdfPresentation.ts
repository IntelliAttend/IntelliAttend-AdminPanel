/**
 * Pure presentation helpers for official PDFs (Phase 11).
 *
 * Kept framework-free so the version grouping, current-revision selection and
 * status labelling can be unit tested without mounting React.
 */
import type { PaperPdf } from './types'

export type PaperPdfBadge = 'current' | 'superseded' | 'failed'

export function formatPdfSize(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Newest version first, then newest revision, so the list reads like history. */
export function sortPdfsNewestFirst(items: PaperPdf[]): PaperPdf[] {
  return [...items].sort(
    (a, b) => b.version_no - a.version_no || b.revision - a.revision,
  )
}

export function pdfsForVersion(items: PaperPdf[], versionId: string): PaperPdf[] {
  return items
    .filter((item) => item.version_id === versionId)
    .sort((a, b) => b.revision - a.revision)
}

/**
 * The PDF a "Download"/"Print" action should target: the current completed
 * revision, or the newest completed revision if none is flagged current.
 */
export function pickCurrentPdf(items: PaperPdf[]): PaperPdf | null {
  return (
    items.find((item) => item.is_current && item.status === 'completed') ??
    items.find((item) => item.status === 'completed') ??
    null
  )
}

export function pickLastFailed(items: PaperPdf[]): PaperPdf | null {
  return items.find((item) => item.status === 'failed') ?? null
}

export function pdfBadge(pdf: PaperPdf): PaperPdfBadge {
  if (pdf.status === 'failed') return 'failed'
  return pdf.is_current ? 'current' : 'superseded'
}

export function pdfBadgeLabel(badge: PaperPdfBadge): string {
  if (badge === 'failed') return 'Failed'
  if (badge === 'current') return 'Current'
  return 'Superseded'
}