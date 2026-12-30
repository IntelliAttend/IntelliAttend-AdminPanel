/** Admin-configurable read-only areas on the admission edit screen.
 *  Keys match `ADMISSION_EDIT_LOCK_AREAS` in the backend settings registry. */
export const ADMISSION_LOCK_AREAS = [
  { key: 'admission_number', label: 'Admission number' },
  { key: 'roll_number', label: 'Roll number' },
  { key: 'admission_dates', label: 'Admission date & date of joining' },
  { key: 'student_contact', label: 'Student & contact details' },
  { key: 'course_placement', label: 'Course, class & placement' },
  { key: 'hostel_transport', label: 'Hostel & transport' },
  { key: 'guardians', label: 'Guardians' },
  { key: 'addresses', label: 'Addresses' },
  { key: 'additional_info', label: 'Additional info' },
  { key: 'fee_record', label: 'Fee record & fee structure' },
  { key: 'medical', label: 'Medical record' },
  { key: 'siblings', label: 'Siblings' },
  { key: 'office_use', label: 'Office use' },
  { key: 'documents', label: 'Documents' },
  { key: 'family_photos', label: 'Family photos' },
  { key: 'notes', label: 'Notes' },
] as const

export type AdmissionLockArea = (typeof ADMISSION_LOCK_AREAS)[number]['key']
export type AdmissionLocks = Partial<Record<AdmissionLockArea, boolean>>

export function parseAdmissionLocks(value: unknown): AdmissionLocks {
  if (!value || typeof value !== 'object') return {}
  const out: AdmissionLocks = {}
  for (const { key } of ADMISSION_LOCK_AREAS) {
    if ((value as Record<string, unknown>)[key] === true) out[key] = true
  }
  return out
}

export function allAdmissionLocks(): AdmissionLocks {
  return Object.fromEntries(ADMISSION_LOCK_AREAS.map((a) => [a.key, true])) as AdmissionLocks
}
