/** Pure helpers for the isolated flower_new_one theme (safe to import in tests). */
import type { CardTemplateMock, PersonMock } from '../types'

export const FLOWER_NEW_ONE_KEY = 'flower_new_one'

/** Footer values are configurable per theme; only this theme uses four. */
export const FLOWER_NEW_ONE_FOOTER = [
  { label: 'DISCIPLINE', icon: 'book' },
  { label: 'KNOWLEDGE', icon: 'bulb' },
  { label: 'COMPASSION', icon: 'heart' },
  { label: 'OPPORTUNITY', icon: 'star' },
] as const

/** Default detail rows for this theme. Staff templates may use other fields. */
export const FLOWER_NEW_ONE_DEFAULT_FIELDS = [
  'admissionNo', 'className', 'fatherName', 'village', 'phone', 'category',
] as const

export const FLOWER_NEW_ONE_FIELD_LABELS: Record<string, string> = {
  admissionNo: 'Admission No',
  className: 'Class',
  fatherName: 'Father Name',
  village: 'Village',
  phone: 'Phone No',
  category: 'Category',
  rollNumber: 'Roll No.',
  section: 'Section',
  branch: 'Branch',
  academicYear: 'Year',
  department: 'Department',
  designation: 'Designation',
}

/**
 * True only for the new isolated theme. Kept as a shared predicate so the
 * artwork router, preview dialog and tests all agree, and so the broad
 * `code.includes('FLOWER')` branch never catches this theme.
 */
export function isFlowerNewOneTemplate(
  template?: Pick<CardTemplateMock, 'code' | 'frontStyle' | 'id'> | null,
): boolean {
  if (!template) return false
  return (
    (template.code || '').toUpperCase() === FLOWER_NEW_ONE_KEY.toUpperCase() ||
    (template.frontStyle || '').toLowerCase() === FLOWER_NEW_ONE_KEY ||
    (template.id || '').toLowerCase().includes(FLOWER_NEW_ONE_KEY)
  )
}

export function flowerNewOneFieldValue(field: string, person: PersonMock): string {
  switch (field) {
    case 'admissionNo': return person.admissionNo ?? person.rollNumber ?? ''
    case 'className': return person.className ?? ''
    case 'fatherName': return person.fatherName ?? ''
    case 'village': return person.village ?? ''
    case 'phone': return person.phone ?? ''
    case 'category': return person.category ?? ''
    case 'rollNumber': return person.rollNumber ?? ''
    case 'section': return person.section ?? ''
    case 'branch': return person.branch ?? ''
    case 'academicYear': return person.academicYear ?? ''
    case 'department': return person.department ?? ''
    case 'designation': return person.designation ?? ''
    default: return ''
  }
}

/** Rows actually rendered on the front: non-structural fields with a value. */
export function flowerNewOneVisibleFields(fields: string[], person: PersonMock): string[] {
  return fields.filter((field) =>
    !['name', 'photo', 'qr'].includes(field) && Boolean(flowerNewOneFieldValue(field, person)),
  )
}

/** Header/QR mottos with a safe fallback for older tenant records. */
export function flowerNewOneMottos(mottos?: string[]): [string, string, string] {
  return [
    mottos?.[0] ?? '',
    mottos?.[1] ?? '',
    mottos?.[2] ?? '',
  ]
}
