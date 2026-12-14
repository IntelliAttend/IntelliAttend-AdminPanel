import { describe, expect, it } from 'vitest'
import {
  apiErrorMessage,
  availableExaminations,
  examCategoryLabel,
  filterTemplates,
  formatUpdated,
  normaliseOrientation,
  normalisePaperSize,
  paperAspect,
  slugifyCode,
} from './types'
import type { ExamCategoryOption, Examination, ExamTemplate } from './types'

const template = (overrides: Partial<ExamTemplate>): ExamTemplate => ({
  id: overrides.id ?? 't1',
  name: overrides.name ?? 'Template',
  code: overrides.code ?? 'tpl-1',
  description: overrides.description ?? null,
  design_json: overrides.design_json ?? { page: { size: 'A4', orientation: 'portrait' } },
  schema_version: 1,
  is_system: overrides.is_system ?? false,
  branding_locked: true,
  status: overrides.status ?? 'active',
  duplicated_from_id: null,
  updated_at: overrides.updated_at ?? null,
  created_at: null,
})

describe('exam-management template helpers', () => {
  it('filters by scope and search', () => {
    const list = [
      template({ id: 'a', name: 'Standard A4', is_system: true }),
      template({ id: 'b', name: 'College Mid Term', is_system: false }),
      template({ id: 'c', name: 'Physics Practical', is_system: false }),
    ]

    expect(filterTemplates(list, { search: '', scope: 'all' })).toHaveLength(3)
    expect(filterTemplates(list, { search: '', scope: 'standard' }).map((t) => t.id)).toEqual(['a'])
    expect(filterTemplates(list, { search: '', scope: 'institution' }).map((t) => t.id)).toEqual(['b', 'c'])
    expect(filterTemplates(list, { search: 'physics', scope: 'all' }).map((t) => t.id)).toEqual(['c'])
    expect(filterTemplates(list, { search: 'tpl-1', scope: 'all' })).toHaveLength(3)
  })

  it('slugifies names into safe codes', () => {
    expect(slugifyCode('College Mid Term Exam!')).toBe('college-mid-term-exam')
    expect(slugifyCode('  A4 — Default  ')).toBe('a4-default')
  })

  it('normalises size and orientation with safe defaults', () => {
    expect(normalisePaperSize('legal')).toBe('LEGAL')
    expect(normalisePaperSize('A5')).toBe('A4')
    expect(normalisePaperSize(undefined)).toBe('A4')
    expect(normaliseOrientation('landscape')).toBe('landscape')
    expect(normaliseOrientation('sideways')).toBe('portrait')
  })

  it('computes a portrait and landscape aspect ratio', () => {
    expect(paperAspect({ page: { size: 'A4', orientation: 'portrait' } })).toBeCloseTo(297 / 210, 3)
    expect(paperAspect({ page: { size: 'A4', orientation: 'landscape' } })).toBeCloseTo(210 / 297, 3)
  })

  it('formats a valid date and ignores an invalid one', () => {
    expect(formatUpdated('2026-11-21T10:00:00Z')).not.toBeNull()
    expect(formatUpdated('not-a-date')).toBeNull()
    expect(formatUpdated(null)).toBeNull()
  })

  it('extracts a backend error message', () => {
    expect(apiErrorMessage({ response: { data: { detail: 'Nope' } } })).toBe('Nope')
    expect(
      apiErrorMessage({ response: { data: { detail: { error_code: 'X', message: 'Refused' } } } }),
    ).toBe('Refused')
    expect(apiErrorMessage(new Error('Network down'))).toBe('Network down')
    expect(apiErrorMessage({}, 'Fallback')).toBe('Fallback')
  })
})

describe('available examinations for filtering', () => {
  const exam = (overrides: Partial<Examination>): Examination => ({
    id: overrides.id ?? 'e1',
    name: overrides.name ?? 'Examination',
    code: null,
    category: 'semester_end',
    academic_year: overrides.academic_year ?? '2026-27',
    semester: null,
    department_id: null,
    program_id: null,
    section_id: null,
    course_code: null,
    exam_series_id: null,
    exam_session_id: null,
    starts_on: null,
    ends_on: null,
    status: overrides.status ?? 'draft',
    settings_json: {},
    updated_at: null,
    created_at: null,
    ...overrides,
  })

  it('keeps drafts and published examinations only', () => {
    const list = [
      exam({ id: 'draft', status: 'draft' }),
      exam({ id: 'published', status: 'published' }),
      exam({ id: 'archived', status: 'archived' }),
    ]
    expect(availableExaminations(list).map((e) => e.id)).toEqual(['draft', 'published'])
  })

  it('never surfaces archived examinations in the filter', () => {
    const list = Array.from({ length: 5 }, (_, i) =>
      exam({ id: `archived-${i}`, status: 'archived' }),
    )
    expect(availableExaminations(list)).toHaveLength(0)
  })
})

describe('exam category labels', () => {
  const options: ExamCategoryOption[] = [
    { value: 'semester_examination', label: 'Semester Examination' },
    { value: 'viva_voce', label: 'Viva Voce' },
  ]

  it('labels a known category and falls back to the raw value', () => {
    expect(examCategoryLabel('viva_voce', options)).toBe('Viva Voce')
    // A legacy value the institution no longer offers still renders readably.
    expect(examCategoryLabel('semester_end', options)).toBe('semester_end')
    expect(examCategoryLabel('anything', undefined)).toBe('anything')
  })
})
