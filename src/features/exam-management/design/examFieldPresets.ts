/**
 * Built-in audience field presets and the merge rules for institution
 * overrides stored in `exam.field_schema`.
 *
 * The same universal setup form renders these fields for every institution;
 * only their visibility, label and required flag differ. Nothing here is a
 * separate school/college designer.
 */
import type { ExamAudience, ExamFieldDef } from '../types'

export type FieldKind = 'text' | 'paper' | 'lookup' | 'column' | 'settings'

export interface FieldPreset extends ExamFieldDef {
  kind: FieldKind
}

const SCHOOL_FIELDS: FieldPreset[] = [
  { key: 'class', label: 'Class', visible: true, required: false, kind: 'text' },
  { key: 'standard', label: 'Standard', visible: false, required: false, kind: 'text' },
  { key: 'grade', label: 'Grade', visible: false, required: false, kind: 'text' },
  { key: 'section', label: 'Section', visible: false, required: false, kind: 'text' },
  { key: 'subject', label: 'Subject', visible: true, required: true, kind: 'paper' },
  { key: 'academic_year', label: 'Academic year', visible: true, required: true, kind: 'column' },
]

const COLLEGE_FIELDS: FieldPreset[] = [
  { key: 'program', label: 'Program', visible: true, required: false, kind: 'lookup' },
  { key: 'semester', label: 'Semester', visible: true, required: false, kind: 'column' },
  { key: 'branch', label: 'Branch / Department', visible: true, required: false, kind: 'lookup' },
  { key: 'regulation', label: 'Regulation', visible: true, required: false, kind: 'settings' },
  { key: 'subject', label: 'Subject', visible: true, required: true, kind: 'paper' },
  { key: 'subject_code', label: 'Subject code', visible: true, required: false, kind: 'paper' },
  { key: 'academic_year', label: 'Academic year', visible: true, required: true, kind: 'column' },
  { key: 'exam_session', label: 'Examination session', visible: false, required: false, kind: 'text' },
]

export const BUILTIN_FIELD_PRESETS: Record<ExamAudience, FieldPreset[]> = {
  school: SCHOOL_FIELDS,
  college: COLLEGE_FIELDS,
}

export function defaultAudienceForInstitution(
  institutionType: string | null | undefined,
): ExamAudience {
  if (institutionType === 'k12' || institutionType === 'coaching') return 'school'
  return 'college'
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

/**
 * Merge the institution override over the built-in preset.
 *
 * Overrides may change `label`, `visible` and `required`, and may add a custom
 * text field. Order follows the built-in preset; custom fields are appended.
 */
export function resolveFieldSchema(
  override: unknown,
): Record<ExamAudience, FieldPreset[]> {
  const raw = asRecord(override)
  const resolve = (audience: ExamAudience): FieldPreset[] => {
    const base = BUILTIN_FIELD_PRESETS[audience]
    const custom = asRecord(raw[audience])
    const merged = base.map((field) => {
      const patch = asRecord(custom[field.key])
      return {
        ...field,
        label:
          typeof patch.label === 'string' && patch.label.trim()
            ? patch.label.trim()
            : field.label,
        visible: typeof patch.visible === 'boolean' ? patch.visible : field.visible,
        required: typeof patch.required === 'boolean' ? patch.required : field.required,
      }
    })
    const known = new Set(base.map((field) => field.key))
    for (const [key, value] of Object.entries(custom)) {
      if (known.has(key)) continue
      const patch = asRecord(value)
      merged.push({
        key,
        label:
          typeof patch.label === 'string' && patch.label.trim()
            ? patch.label.trim()
            : key.replace(/_/g, ' '),
        visible: patch.visible !== false,
        required: patch.required === true,
        kind: 'text',
      })
    }
    return merged
  }
  return { school: resolve('school'), college: resolve('college') }
}

export function visibleFields(
  schema: Record<ExamAudience, FieldPreset[]>,
  audience: ExamAudience,
): FieldPreset[] {
  return schema[audience].filter((field) => field.visible)
}

export function isFieldVisible(
  schema: Record<ExamAudience, FieldPreset[]>,
  audience: ExamAudience,
  key: string,
): boolean {
  return schema[audience].some((field) => field.key === key && field.visible)
}

export function fieldDefinition(
  schema: Record<ExamAudience, FieldPreset[]>,
  audience: ExamAudience,
  key: string,
): FieldPreset | undefined {
  return schema[audience].find((field) => field.key === key)
}

/** Validate visible+required fields against the current form values. */
export function requiredFieldErrors(
  schema: Record<ExamAudience, FieldPreset[]>,
  audience: ExamAudience,
  values: Record<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const field of visibleFields(schema, audience)) {
    if (!field.required) continue
    if (!(values[field.key] ?? '').trim()) {
      errors[field.key] = `${field.label} is required.`
    }
  }
  return errors
}