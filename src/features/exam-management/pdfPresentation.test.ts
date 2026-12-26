import { describe, expect, it } from 'vitest'
import type { PaperPdf } from './types'
import {
  formatPdfSize,
  pdfBadge,
  pdfBadgeLabel,
  pdfsForVersion,
  pickCurrentPdf,
  pickLastFailed,
  sortPdfsNewestFirst,
} from './pdfPresentation'

const pdf = (overrides: Partial<PaperPdf>): PaperPdf => ({
  id: overrides.id ?? 'p1',
  paper_id: 'paper-1',
  version_id: overrides.version_id ?? 'v1',
  version_no: overrides.version_no ?? 1,
  revision: overrides.revision ?? 1,
  status: overrides.status ?? 'completed',
  is_current: overrides.is_current ?? true,
  artifact_id: overrides.artifact_id ?? 'a1',
  file_name: overrides.file_name ?? 'paper-v1.pdf',
  page_count: overrides.page_count ?? 3,
  size_bytes: overrides.size_bytes ?? 1024,
  content_hash: overrides.content_hash ?? 'hash',
  generated_by: 'u-1',
  generated_at: overrides.generated_at ?? '2026-01-01T00:00:00+00:00',
  created_at: overrides.created_at ?? '2026-01-01T00:00:00+00:00',
  error_code: overrides.error_code ?? null,
  error_message: overrides.error_message ?? null,
})

describe('pdf presentation helpers', () => {
  it('formats sizes', () => {
    expect(formatPdfSize(null)).toBe('—')
    expect(formatPdfSize(0)).toBe('—')
    expect(formatPdfSize(512)).toBe('512 B')
    expect(formatPdfSize(2048)).toBe('2 KB')
    expect(formatPdfSize(5 * 1024 * 1024)).toBe('5.0 MB')
  })

  it('sorts newest version then revision first', () => {
    const items = [
      pdf({ id: 'a', version_no: 1, revision: 2 }),
      pdf({ id: 'b', version_no: 2, revision: 1 }),
      pdf({ id: 'c', version_no: 2, revision: 2 }),
    ]
    expect(sortPdfsNewestFirst(items).map((p) => p.id)).toEqual(['c', 'b', 'a'])
  })

  it('selects the current completed revision and ignores failures', () => {
    const items = [
      pdf({ id: 'old', revision: 1, is_current: false }),
      pdf({ id: 'failed', revision: 2, is_current: false, status: 'failed', artifact_id: null }),
      pdf({ id: 'live', revision: 3, is_current: true }),
    ]
    expect(pickCurrentPdf(items)?.id).toBe('live')
    expect(pickCurrentPdf([])).toBeNull()
    expect(pickLastFailed(items)?.id).toBe('failed')
  })

  it('falls back to the newest completed revision', () => {
    const items = [
      pdf({ id: 'newer', revision: 2, is_current: false }),
      pdf({ id: 'older', revision: 1, is_current: false }),
    ]
    expect(pickCurrentPdf(items)?.id).toBe('newer')
  })

  it('filters a version and sorts revisions', () => {
    const items = [
      pdf({ id: 'v1r1', version_id: 'v1', revision: 1 }),
      pdf({ id: 'v2r1', version_id: 'v2', revision: 1 }),
      pdf({ id: 'v1r2', version_id: 'v1', revision: 2 }),
    ]
    expect(pdfsForVersion(items, 'v1').map((p) => p.id)).toEqual(['v1r2', 'v1r1'])
  })

  it('labels status badges', () => {
    expect(pdfBadgeLabel(pdfBadge(pdf({ is_current: true })))).toBe('Current')
    expect(pdfBadgeLabel(pdfBadge(pdf({ is_current: false })))).toBe('Superseded')
    expect(pdfBadgeLabel(pdfBadge(pdf({ status: 'failed' })))).toBe('Failed')
  })
})