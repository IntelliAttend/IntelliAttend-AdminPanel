/** Shared institution-type vocabulary used across setup steps and policies. */
/** UDISE+ school categories (2025-26) and AISHE programme levels. */
export const BAND_LABELS: Record<string, string> = {
  pre_primary_only: 'Pre-primary only (UDISE 12)',
  primary_1_5: 'Primary, classes 1–5 (UDISE 1)',
  upper_primary_1_8: 'Upper primary, classes 1–8 (UDISE 2)',
  upper_primary_6_8: 'Upper primary only, classes 6–8 (UDISE 4)',
  secondary_1_10: 'Secondary, classes 1–10 (UDISE 6)',
  secondary_6_10: 'Secondary, classes 6–10 (UDISE 7)',
  secondary_9_10: 'Secondary only, classes 9–10 (UDISE 8)',
  higher_secondary_1_12: 'Composite K–12, classes 1–12 (UDISE 3)',
  higher_secondary_6_12: 'Higher secondary, classes 6–12 (UDISE 5)',
  higher_secondary_9_12: 'Higher secondary, classes 9–12 (UDISE 10)',
  senior_secondary_11_12: 'Senior secondary / junior college, 11–12 (UDISE 11)',
  certificate: 'Certificate programme', diploma: 'Diploma programme',
  pg_diploma: 'PG diploma', undergraduate: 'Undergraduate',
  postgraduate: 'Postgraduate', integrated: 'Integrated degree', phd: 'Doctoral (PhD)',
  university_with_colleges: 'University with affiliated colleges',
  school_coaching: 'School-subject coaching', competitive_exam: 'Competitive exam training',
  professional_certification: 'Professional certification', skill_training: 'Skill / vocational training',
}
export const SUBTYPE_LABELS: Record<string, string> = {
  government: 'Government', aided: 'Aided', private: 'Private', private_unaided: 'Private unaided',
  engineering: 'Engineering / technology (AICTE)', general_degree: 'General degree (UGC)',
  professional: 'Professional (medical / law / pharmacy)', polytechnic: 'Polytechnic / diploma',
  standalone_diploma: 'Standalone diploma institution',
  constituent_college: 'Constituent college of a university', affiliated_college: 'Affiliated college',
  central: 'Central university', state: 'State university', deemed: 'Deemed university', university_private: 'Private university',
  school_subject: 'School subjects', competitive_exam: 'Competitive exams',
  professional_exam: 'Professional exams', skill_training: 'Skill training',
}
export const TYPE_LABELS: Record<string, string> = {
  k12: 'School', college: 'College', university: 'University', coaching: 'Coaching centre',
}
export const ARCHETYPE_LABELS: Record<string, string> = {
  k12_school: 'School preset', engineering_college: 'Engineering college preset',
  university: 'University preset', coaching_center: 'Coaching preset',
}
/** The institution chooses which levels it actually serves — the super admin
 * only provisions the broad type. Same vocabulary as the backend band keys. */
export const BAND_OPTIONS_BY_TYPE: Record<string, string[]> = {
  k12: ['pre_primary_only', 'primary_1_5', 'upper_primary_1_8', 'upper_primary_6_8', 'secondary_1_10', 'secondary_6_10', 'secondary_9_10', 'higher_secondary_1_12', 'higher_secondary_6_12', 'higher_secondary_9_12', 'senior_secondary_11_12'],
  college: ['certificate', 'diploma', 'pg_diploma', 'undergraduate', 'postgraduate', 'integrated'],
  university: ['undergraduate', 'postgraduate', 'integrated', 'phd', 'university_with_colleges'],
  coaching: ['school_coaching', 'competitive_exam', 'professional_certification', 'skill_training'],
}
export const SUBTYPE_OPTIONS_BY_TYPE: Record<string, string[]> = {
  k12: ['government', 'aided', 'private', 'private_unaided'],
  college: ['engineering', 'general_degree', 'professional', 'polytechnic', 'standalone_diploma', 'constituent_college', 'affiliated_college'],
  university: ['central', 'state', 'deemed', 'university_private'],
  coaching: ['school_subject', 'competitive_exam', 'professional_exam', 'skill_training'],
}
export const DEFAULTS_BY_TYPE: Record<string, { terms: string; levels: string; admission: string }> = {
  k12: { terms: 'Wing / Class–Grade / Section / Term', levels: 'UDISE school categories, annual-grade progression', admission: 'Regular, Transfer / Migration, Re-admission' },
  college: { terms: 'Department / Program–Branch / Section / Semester', levels: 'AISHE college programmes, credit-based progression', admission: 'Regular, Lateral Entry, Transfer / Migration, Re-admission' },
  university: { terms: 'Department / Program / Section / Semester', levels: 'UG / PG / doctoral, credit-based progression', admission: 'Regular, Lateral Entry, Transfer / Migration, Re-admission' },
  coaching: { terms: 'Wing / Batch–Class / Section / Term', levels: 'Batch-based coaching, annual-grade progression', admission: 'Regular, Re-admission' },
}
