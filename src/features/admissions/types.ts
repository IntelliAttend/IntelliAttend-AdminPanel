import type { FeeLedger } from '../fees/hooks/useFees'

/**
 * Admission domain types.
 *
 * Single source of truth for the admission entry flow. Mirrors the backend
 * `AdmissionCreate` / `AdmissionOut` / `AdmissionDetail` schemas in
 * `backend/app/modules/admissions/schemas.py`. Keep these in sync with
 * `backend/tests/workflow/test_adminpanel_contract.py`.
 */

export type AdmissionState =
  | 'draft'
  | 'registered'
  | 'fee_agreed'
  | 'approved'
  | 'student'
  | 'rejected'
  | 'cancelled'

/**
 * Actions dispatched by the admissions action bar.
 * 'enrol' is a UI-only action: it routes to `useEnrolAdmission`
 * (POST /{id}/enrol), not to the generic /act endpoint. The other five are
 * real WorkflowEngine actions sent to /act.
 */
export type AdmissionAction =
  | 'submit'
  | 'agree_fee'
  | 'approve'
  | 'reject'
  | 'cancel'
  | 'resume'
  | 'enrol'

/** Institution-configured admission service/category (setup setting
 *  `admission_services`); defaults DayScholar/Residential/Semi-Residential/Transport. */
export type StudentCategory = string

export type GuardianRelation =
  | 'Father' | 'Mother' | 'Guardian' | 'Brother' | 'Sister'
  | 'Uncle' | 'Aunt' | 'Grandfather' | 'Grandmother' | 'Other'

export interface StudentGuardian {
  id?: string
  relation?: string | null
  name: string
  occupation?: string | null
  qualification?: string | null
  annual_income?: number | null
  mobile_phone?: string | null
  land_phone?: string | null
  email?: string | null
  pancard_no?: string | null  // masked to last 4 on read
  is_primary?: boolean
}

export interface StudentAddress {
  id?: string
  kind: 'correspondence' | 'permanent'
  house_no?: string | null
  street?: string | null
  city?: string | null
  state_name?: string | null
  country?: string | null
  pincode?: string | null
}

export interface AdmissionContact {
  id?: string
  kind: 'performance' | 'emergency'
  name?: string | null
  phone?: string | null
  email?: string | null
}

export interface StudentSibling {
  id?: string
  name: string
  relation?: string | null
  course_studying?: string | null
  institution?: string | null
}

export interface StudentNote {
  id?: string
  note_text: string
  recorded_by?: string | null
  created_at?: string | null
}

export interface StudentMedicalNote {
  id?: string
  notes?: string | null
}

export interface StudentMedicalObservation {
  id?: string
  observed_on?: string | null
  obs_type?: string | null
  result?: string | null
}

export interface StudentIllnessRecord {
  id?: string
  recorded_on?: string | null
  recorded_at?: string | null
  reported_by?: string | null
  illness_details?: string | null
  treatment_details?: string | null
  further_details?: string | null
  attachments?: Record<string, unknown>[] | null
}

export interface StudentOfficeFlag {
  id?: string
  particular?: string | null
  kind?: 'approval' | 'collection'
  approved?: boolean
  approval_date?: string | null
  issued_date?: string | null
  collected?: boolean
  collected_date?: string | null
  remarks?: string | null
}

export interface StudentOfficeUse {
  id?: string
  admission_status?: string | null
  hostel_allotted?: boolean
  transport_allotted?: boolean
  bus_route?: string | null
  stage?: string | null
  special_care?: string | null
  declaration?: string | null
  special_observations?: string | null
  special_instructions?: string | null
  fee_adjustments?: string | null
  remarks?: string[] | null
  flags?: StudentOfficeFlag[]
}

export interface StudentDocument {
  id?: string
  received_on?: string | null
  document_title?: string | null
  doc_type?: string | null
  received_by?: string | null
  doc_location?: string | null
  collected_by?: string | null
  remarks?: string | null
  attachment_key?: string | null
  attachment_name?: string | null
  size_bytes?: number | null
  returned_on?: string | null
  returned_by?: string | null
  signature_thumb_taken?: boolean
  attachment_url?: string | null
  verified_at?: string | null
  verified_by?: string | null
}

export interface StudentFamilyPhoto {
  id?: string
  attachment_key?: string | null
  attachment_name?: string | null
  content_type?: string | null
  size_bytes?: number | null
  sha256?: string | null
  caption?: string | null
  url?: string | null
}

export interface AdmissionRow {
  id: string
  application_no: string
  admission_no: string | null
  state: AdmissionState
  student_name: string
  first_name: string | null
  middle_name: string | null
  last_name: string | null
  surname: string | null
  full_name: string | null
  house_name: string | null
  admission_date: string | null
  branch: string | null
  category: string | null
  study_session: string | null
  date_of_joining: string | null
  student_mobile: string | null
  student_email: string | null
  performance_contact: string | null
  emergency_contact: string | null
  contact_emails: string | null
  guardian_name: string | null
  guardian_phone: string | null
  guardian_phone_verified_at?: string | null
  guardian_email: string | null
  guardian_relation: string | null
  guardian_occupation: string | null
  address: string | null
  city: string | null
  state_name: string | null
  pincode: string | null
  programme_id: string | null
  campus_id: string | null
  section_id: string | null
  academic_year?: string | null
  admission_type?: string | null
  gender?: string | null
  class_level?: string | null
  dob?: string | null
  roll_number?: string | null
  previous_school?: string | null
  counsellor?: string | null
  quota?: string | null
  term_id?: string | null
  fee_structure_id?: string | null
  source: string | null
  campaign: string | null
  remarks: string | null
  created_at: string | null
  onboarding_progress?: number | null
  onboarding_tabs?: Record<string, boolean> | null
  deleted_at?: string | null
}

export interface AdmissionDetail extends AdmissionRow {
  workflow_instance_id: string | null
  blood_group: string | null
  previous_school: string | null
  previous_class: string | null
  previous_board: string | null
  previous_percentage: number | null
  previous_year: number | null
  allergies: string | null
  chronic_conditions: string | null
  medication: string | null
  medical_notes: string | null
  fee_structure_id: string | null
  fee_selected_at: string | null
  approved_by: string | null
  approved_at: string | null
  class_level: string | null
  roll_number: string | null
  student_id: string | null
  enrolled_at: string | null
  checklist_instance_ids: string[]
  guardians: StudentGuardian[]
  addresses: StudentAddress[]
  contacts: AdmissionContact[]
  medical_note?: StudentMedicalNote | null
  medical_observations: StudentMedicalObservation[]
  illness_records: StudentIllnessRecord[]
  office_use?: StudentOfficeUse | null
  documents: StudentDocument[]
  family_photos: StudentFamilyPhoto[]
  siblings: StudentSibling[]
  notes: StudentNote[]
  additional_info?: StudentAdditionalInfo | null
  subjects?: Array<{ code: string; name: string; type?: string | null; credits?: number | null }> | null
  fee_ledger?: FeeLedger | null
  fee_summary?: FeeLedger['totals'] | null
}

export interface StudentAdditionalInfo {
  id?: string
  nationality?: string | null
  mother_tongue?: string | null
  religion?: string | null
  caste_category?: string | null
  caste?: string | null
  aadhaar_card_no?: string | null
  pan_ration_card_no?: string | null
  father_aadhaar_no?: string | null
  mother_aadhaar_no?: string | null
  mother_bank_acc_no?: string | null
  bank_name?: string | null
  apaar_id?: string | null
  ifsc_code?: string | null
  bank_branch?: string | null
  primary_admn_no?: string | null
  previous_school_class?: string | null
  place_of_birth?: string | null
  district?: string | null
  taluka?: string | null
  country?: string | null
  house?: string | null
  second_language?: string | null
  third_language?: string | null
  identification_mark_1?: string | null
  identification_mark_2?: string | null
  child_id?: string | null
  pen_no?: string | null
  ncc_no?: string | null
}

export interface AdmissionCreatePayload {
  student_name: string
  admission_no?: string | null
  roll_number?: string | null
  first_name?: string | null
  middle_name?: string | null
  last_name?: string | null
  surname?: string | null
  full_name?: string | null
  house_name?: string | null
  dob?: string | null
  gender?: string | null
  blood_group?: string | null
  address?: string | null
  city?: string | null
  state_name?: string | null
  pincode?: string | null
  guardian_name?: string | null
  guardian_relation?: string | null
  guardian_phone?: string | null
  guardian_email?: string | null
  guardian_occupation?: string | null
  previous_school?: string | null
  previous_class?: string | null
  previous_board?: string | null
  previous_percentage?: number | null
  previous_year?: number | null
  allergies?: string | null
  chronic_conditions?: string | null
  medication?: string | null
  medical_notes?: string | null
  source?: string | null
  campaign?: string | null
  counsellor?: string | null
  enquiry_fee?: number | null
  remarks?: string | null
  programme_id?: string | null
  campus_id?: string | null
  section_id?: string | null
  class_level?: string | null
  batch_year?: number | null
  academic_year?: string | null
  batch_id?: number | null
  admission_type?: string | null
  quota?: string | null
  term_id?: string | null
  fee_structure_id?: string | null
  admission_date?: string | null
  branch?: string | null
  category?: StudentCategory | null
  study_session?: string | null
  date_of_joining?: string | null
  student_mobile?: string | null
  student_email?: string | null
  performance_contact?: string | null
  emergency_contact?: string | null
  contact_emails?: string | null
  guardians?: StudentGuardian[] | null
  addresses?: StudentAddress[] | null
  contacts?: AdmissionContact[] | null
  medical_note?: StudentMedicalNote | null
  medical_observations?: StudentMedicalObservation[] | null
  illness_records?: StudentIllnessRecord[] | null
  office_use?: StudentOfficeUse | null
  documents?: StudentDocument[] | null
  family_photos?: StudentFamilyPhoto[] | null
  siblings?: StudentSibling[] | null
  notes?: StudentNote[] | null
  additional_info?: StudentAdditionalInfo | null
}

export interface AdmissionCommitPayload extends AdmissionCreatePayload {
  admission_no?: string | null
  roll_number?: string | null
  academic_year: string
  semester?: string
}

export type AdmissionUpdatePayload = Partial<AdmissionCreatePayload>