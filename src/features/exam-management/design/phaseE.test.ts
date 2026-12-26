import { describe, expect, it } from 'vitest'
import {
  defaultAudienceForInstitution,
  requiredFieldErrors,
  resolveFieldSchema,
  visibleFields,
} from './examFieldPresets'
import { filterTemplates, templateMeta } from '../types'
import type { ExamTemplate } from '../types'

function template(id: string, audience: string, level: string, isSystem = false): ExamTemplate {
  return {
    id,
    name: `Template ${id}`,
    code: `code-${id}`,
    description: null,
    design_json: { meta: { audience, level, tags: [] } },
    schema_version: 4,
    is_system: isSystem,
    branding_locked: true,
    status: 'active',
    duplicated_from_id: null,
    updated_at: null,
    created_at: null,
  }
}

describe('audience defaults', () => {
  it('maps institution types to an audience', () => {
    expect(defaultAudienceForInstitution('k12')).toBe('school')
    expect(defaultAudienceForInstitution('coaching')).toBe('school')
    expect(defaultAudienceForInstitution('college')).toBe('college')
    expect(defaultAudienceForInstitution('university')).toBe('college')
    expect(defaultAudienceForInstitution(undefined)).toBe('college')
  })
})

describe('field presets', () => {
  it('provides the school and college field sets', () => {
    const schema = resolveFieldSchema(undefined)
    const school = schema.school.map((field) => field.key)
    expect(school).toEqual(expect.arrayContaining(['class', 'standard', 'grade', 'subject', 'academic_year']))
    const college = schema.college.map((field) => field.key)
    expect(college).toEqual(
      expect.arrayContaining(['program', 'semester', 'branch', 'regulation', 'subject_code', 'exam_session']),
    )
  })

  it('merges institution overrides and keeps custom fields', () => {
    const schema = resolveFieldSchema({
      school: {
        class: { visible: false },
        grade: { label: 'Grade / Standard', required: true },
        house: { label: 'House', visible: true, required: false },
      },
    })
    const classField = schema.school.find((field) => field.key === 'class')
    expect(classField?.visible).toBe(false)
    const grade = schema.school.find((field) => field.key === 'grade')
    expect(grade?.label).toBe('Grade / Standard')
    expect(grade?.required).toBe(true)
    expect(schema.school.some((field) => field.key === 'house')).toBe(true)
    // Other audiences are untouched.
    expect(schema.college.find((field) => field.key === 'program')?.visible).toBe(true)
  })

  it('reports required-field errors only for visible required fields', () => {
    const schema = resolveFieldSchema({ school: { class: { required: true } } })
    const errors = requiredFieldErrors(schema, 'school', {
      subject: '',
      academic_year: '',
    })
    expect(errors.class).toBeTruthy()
    expect(errors.academic_year).toBeTruthy()
    const filled = requiredFieldErrors(schema, 'school', {
      class: 'V',
      subject: 'Maths',
      academic_year: '2026-27',
    })
    expect(filled).toEqual({})
    expect(visibleFields(schema, 'school').every((field) => field.visible)).toBe(true)
  })
})

describe('template filtering', () => {
  const templates = [
    template('s1', 'school', 'primary'),
    template('s2', 'school', 'secondary'),
    template('c1', 'college', 'engineering'),
    template('c2', 'college', 'postgrad'),
    template('plain', '', '', true),
  ]

  it('filters by audience and level, with an all option', () => {
    const school = filterTemplates(templates, { search: '', scope: 'all', audience: 'school' })
    expect(school.map((t) => t.id)).toEqual(['s1', 's2'])
    const primary = filterTemplates(templates, {
      search: '',
      scope: 'all',
      audience: 'school',
      level: 'primary',
    })
    expect(primary.map((t) => t.id)).toEqual(['s1'])
    const all = filterTemplates(templates, {
      search: '',
      scope: 'all',
      audience: 'all',
      level: 'all',
    })
    expect(all).toHaveLength(5)
  })

  it('reads classification from the design meta', () => {
    expect(templateMeta(templates[2])).toMatchObject({ audience: 'college', level: 'engineering' })
    expect(templateMeta(templates[4])).toEqual({ audience: '', level: '', tags: [] })
  })
})