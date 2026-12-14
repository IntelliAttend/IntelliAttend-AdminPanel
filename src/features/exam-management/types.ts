/**
 * Types and helpers for the Examination Management template library.
 *
 * These shapes mirror the Phase 3 backend exactly (see
 * backend/app/modules/exam_management/schemas.py and service.py). Do not
 * guess fields — keep this file in step with the API.
 */

export type PaperSize = 'A4' | 'A3' | 'LEGAL'
export type PaperOrientation = 'portrait' | 'landscape'
export type PrintSides = 'single' | 'double'
export type TemplateStatus = 'active' | 'archived'
export type TemplateAssetKind = 'college_logo' | 'intelliattend_logo' | 'image' | 'other'

/** Lifecycle bucket for the archive / trash management surface. */
export type LifecycleFilter = 'active' | 'archived' | 'trash'

/** Retention periods (days) offered when moving a template or paper to Trash. */
export const RETENTION_DAY_OPTIONS = [15, 30] as const

export interface TrashInput {
  retention_days: number
  /** Acknowledge the protection on a submitted paper. */
  force?: boolean
}

/**
 * The examination category.
 *
 * The vocabulary is institution-type specific and owned by the backend
 * (`GET /api/v1/exam-setup/categories`): a school is offered school
 * categories and a college/university higher-education ones. It is therefore
 * an open string rather than a closed union — a record created under an older
 * list keeps its value and still renders.
 */
export type ExamCategory = string

export interface ExamCategoryOption {
  value: string
  label: string
}

export interface ExamCategoriesResponse {
  institution_type: string | null
  audience: ExamAudience
  /** The categories this institution may choose from. */
  categories: ExamCategoryOption[]
  /** Every known category, legacy values included, for label lookups. */
  all_categories: ExamCategoryOption[]
}

/** Human label for a category value, falling back to the raw value. */
export function examCategoryLabel(
  category: string,
  options: ExamCategoryOption[] | undefined,
): string {
  return options?.find((option) => option.value === category)?.label ?? category
}

export type ExaminationStatus = 'draft' | 'published' | 'archived'
export type PaperStatus =
  | 'draft'
  | 'assigned'
  | 'in_progress'
  | 'submitted'
  | 'locked'
  | 'archived'
export type VersionStatus = 'draft' | 'submitted' | 'locked' | 'superseded'

/**
 * Examination-level fields that the Phase 3 schema keeps in `settings_json`.
 * The columns cover dates and academic context; duration, start time, maximum
 * marks and general instructions are stored here by convention so no
 * migration is needed. The backend already reads `max_marks` from this object
 * when validating a paper draft.
 */
export interface ExaminationSettings {
  start_time?: string
  duration_minutes?: number
  max_marks?: number
  instructions?: string
  [key: string]: unknown
}

export interface Examination {
  id: string
  name: string
  code: string | null
  category: ExamCategory
  academic_year: string
  semester: string | null
  department_id: string | null
  program_id: string | null
  section_id: string | null
  course_code: string | null
  exam_series_id: number | null
  exam_session_id: number | null
  starts_on: string | null
  ends_on: string | null
  status: ExaminationStatus
  settings_json: ExaminationSettings
  updated_at: string | null
  created_at: string | null
}

export interface CreateExaminationInput {
  name: string
  code?: string | null
  category: ExamCategory
  academic_year: string
  semester?: string | null
  department_id?: string | null
  program_id?: string | null
  section_id?: string | null
  course_code?: string | null
  starts_on?: string | null
  ends_on?: string | null
  settings_json?: ExaminationSettings
}

export type UpdateExaminationInput = Partial<CreateExaminationInput>

export interface PaperVersion {
  id: string
  paper_id: string
  version_no: number
  version_label: string | null
  status: VersionStatus
  is_current: boolean
  previous_version_id: string | null
  content_hash: string | null
  change_summary: string | null
  submitted_at: string | null
  locked_at: string | null
  created_at: string | null
}

export interface ExamPaperSummary {
  id: string
  paper_code: string
  title: string
  subject_name: string
  subject_code: string | null
  examination_id: string
  template_id: string
  status: PaperStatus
  lifecycle?: LifecycleFilter
  deleted_at?: string | null
  purge_after?: string | null
  retention_days?: number | null
  current_version_no: number
  paper_size: PaperSize
  orientation: PaperOrientation
  print_sides: PrintSides
  branding_locked: boolean
  updated_at: string | null
  created_at: string | null
}

export interface ExamPaper extends ExamPaperSummary {
  current_version: PaperVersion
}

export interface PaperSectionRecord {
  id: string
  paper_version_id: string
  parent_section_id: string | null
  section_order: number
  title: string
  instructions: string | null
  marks_total: number | null
  metadata_json?: Record<string, unknown> | null
}

export interface PaperQuestionRecord {
  id: string
  paper_version_id: string
  section_id: string | null
  question_order: number
  question_number: string | null
  question_type: PaperQuestionTypeApi
  content_json: Record<string, unknown>
  prompt_text: string | null
  options_json: unknown[] | null
  answer_json: Record<string, unknown> | null
  marks: number
  difficulty: string | null
  choice_group: string | null
  choice_label: string | null
  syllabus_unit_id: string | null
  course_outcome_id: string | null
}

export type PaperQuestionTypeApi =
  | 'descriptive'
  | 'short_answer'
  | 'long_answer'
  | 'mcq'
  | 'numerical'
  | 'internal_choice'

export interface PaperDetail {
  paper: ExamPaper
  examination: Examination
  template: ExamTemplate
  version: PaperVersion
  sections: PaperSectionRecord[]
  questions: PaperQuestionRecord[]
  marks_total: number
  question_count?: number
  /** False once faculty may no longer read the frozen content (post-submit). */
  content_available?: boolean
  submission?: PaperSubmission | null
  /** Set on a reopened draft: the previously submitted version, as history. */
  previous_submission?: (PaperSubmission & { version_no?: number }) | null
  reopened_from_version_no?: number | null
  /** Exam-branch review thread for the version being shown. */
  review?: PaperReview | null
  /** On a reopened draft: the review that requested the correction. */
  previous_review?: PaperReview | null
}

export type ReviewStatus = 'pending' | 'in_review' | 'reviewed' | 'changes_requested'

export interface ReviewComment {
  id: string
  review_id: string
  author_id: string | null
  section_id: string | null
  question_id: string | null
  body: string
  created_at: string | null
}

export interface PaperReview {
  id: string
  paper_id: string
  version_id: string
  version_no: number
  status: ReviewStatus
  overall_comment: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  returned_at: string | null
  created_at: string | null
  updated_at: string | null
  comments: ReviewComment[]
}

/** One version's review state in the paper review history. */
export interface PaperReviewThread {
  paper_id: string
  version_id: string
  version_no: number
  version_status: VersionStatus
  is_current: boolean
  submitted_at: string | null
  created_at: string | null
  review_status: ReviewStatus | null
  review: PaperReview | null
}

export interface PaperReviewList {
  paper_id: string
  items: PaperReviewThread[]
}

// ── Official PDFs (Phase 11) ───────────────────────────────────────────

export type PaperPdfStatus = 'completed' | 'failed'

/** One generated official PDF for an immutable (paper, version) pair. */
export interface PaperPdf {
  id: string
  paper_id: string
  version_id: string
  version_no: number
  revision: number
  status: PaperPdfStatus
  is_current: boolean
  artifact_id: string | null
  file_name: string | null
  page_count: number | null
  size_bytes: number | null
  content_hash: string | null
  generated_by: string | null
  generated_at: string | null
  created_at: string | null
  error_code: string | null
  error_message: string | null
}

export interface PaperPdfList {
  paper_id: string
  paper_code: string
  items: PaperPdf[]
}

export interface GeneratePaperPdfInput {
  version_id: string
  regenerate?: boolean
}

/** A row in the Exam Branch review workspace. */
export interface ReviewWorkspaceRow {
  paper_id: string
  paper_code: string
  title: string
  subject_name: string
  subject_code: string | null
  examination_id: string
  examination_name: string | null
  academic_year: string | null
  department_id: string | null
  department_name: string | null
  category: string | null
  paper_status: PaperStatus
  current_version_no: number
  current_version_status: VersionStatus | null
  assignment_id: string | null
  assignment_status: AssignmentStatus | null
  faculty_user_id: string | null
  faculty_name: string | null
  submitted: boolean
  submitted_version_no: number | null
  submitted_at: string | null
  submission_status: 'submitted' | 'pending'
  review_status: ReviewStatus | null
  review_version_no: number | null
  reviewed_at: string | null
  returned_at: string | null
  is_reopened: boolean
  updated_at: string | null
}

export interface ReviewWorkspaceSummary {
  total_examinations: number
  total_papers: number
  assigned_papers: number
  pending_submissions: number
  submitted_papers: number
  reopened_drafts: number
  awaiting_review: number
  returned_for_correction: number
}

export interface ReviewWorkspaceResult {
  summary: ReviewWorkspaceSummary
  items: ReviewWorkspaceRow[]
  total: number
}

export type ReviewWorkspaceFilters = Partial<{
  examination_id: string
  academic_year: string
  department_id: string
  subject: string
  faculty_user_id: string
  paper_status: string
  submission_status: string
  review_status: string
}>

/** Immutable submission metadata. Never carries the submitted content. */
export interface PaperSubmission {
  id: string
  paper_id: string
  version_id: string
  assignment_id: string | null
  submitted_by: string | null
  submission_status: 'submitted' | 'locked'
  content_hash: string
  submitted_at: string | null
}

export interface SubmitPaperResult extends PaperSubmission {
  paper_code: string
  version_no: number
  marks_total: number
  question_count: number
  status: VersionStatus
}

/** Response of `POST /exam-papers/{id}/reopen`: the new draft metadata. */
export interface ReopenPaperResult extends ExamPaper {
  reopened_from_version_no: number
  previous_submission: PaperSubmission & { version_no?: number }
}

export interface CreatePaperInput {
  examination_id: string
  template_id: string
  title: string
  subject_name: string
  subject_code?: string | null
  paper_size?: PaperSize
  orientation?: PaperOrientation
  print_sides?: PrintSides
}

export interface UpdatePaperInput {
  title?: string
  subject_name?: string
  subject_code?: string | null
  template_id?: string
  paper_size?: PaperSize
  orientation?: PaperOrientation
  print_sides?: PrintSides
  expected_updated_at?: string | null
}

export interface DraftSectionInput {
  ref: string
  parent_ref?: string | null
  title: string
  instructions?: string | null
  section_order: number
  marks_total?: number | null
  metadata_json?: Record<string, unknown> | null
}

export interface DraftQuestionInput {
  section_ref: string
  question_order: number
  question_number?: string | null
  question_type: PaperQuestionTypeApi
  content_json: Record<string, unknown>
  prompt_text?: string | null
  options_json?: unknown[] | null
  answer_json?: Record<string, unknown> | null
  marks: number
  difficulty?: string | null
  choice_group?: string | null
  choice_label?: string | null
}

export interface SaveDraftInput {
  sections: DraftSectionInput[]
  questions: DraftQuestionInput[]
  change_summary?: string | null
  expected_content_hash?: string | null
}

export interface SaveDraftResult {
  paper_id: string
  paper_code: string
  version_no: number
  content_hash: string
  marks_total: number
  sections: number
  questions: number
}

// ── Faculty assignments ────────────────────────────────────────────────

export type AssignmentStatus = 'pending' | 'accepted' | 'completed' | 'expired' | 'revoked'

/**
 * One faculty assignment to a paper. The raw link token is never part of this
 * shape: it is returned once by the create/reissue call and never stored.
 */
export interface PaperAssignment {
  id: string
  paper_id: string
  faculty_user_id: string
  assigned_by: string | null
  status: AssignmentStatus
  deadline_at: string | null
  token_expires_at: string | null
  revoked_at: string | null
  instructions: string | null
  has_token: boolean
  created_at: string | null
  is_expired?: boolean
  /** True when this assignment's faculty has submitted its paper. */
  submitted?: boolean
  submission_id?: string
  submission_status?: 'submitted' | 'locked'
  submitted_at?: string | null
  version_no?: number | null
  /** Paper state: "locked" when submitted, "in_progress" after a reopen. */
  paper_status?: string
  current_version_no?: number
  /** A submitted paper that has been reopened into a new editable draft. */
  is_reopened?: boolean
  /** Exam-branch review state of the latest submitted version. */
  review_status?: ReviewStatus | null
  paper_title?: string
  paper_code?: string
  subject_name?: string
  subject_code?: string | null
  examination_id?: string
  examination_name?: string
}

/** Response of create/reissue: the only time the raw token is exposed. */
export interface PaperAssignmentWithToken extends PaperAssignment {
  assignment_token?: string
  paper_code?: string
}

export interface CreateAssignmentInput {
  faculty_user_id: string
  deadline_at?: string | null
  token_expires_at?: string | null
  instructions?: string | null
}

export interface ReissueAssignmentInput {
  token_expires_at?: string | null
}

export interface PageDesign {
  page?: {
    size?: PaperSize | string
    orientation?: PaperOrientation | string
    margins?: string
  }
  header?: Record<string, unknown>
  [key: string]: unknown
}

export interface ExamTemplate {
  id: string
  name: string
  code: string
  description: string | null
  design_json: PageDesign
  schema_version: number
  is_system: boolean
  branding_locked: boolean
  status: TemplateStatus
  lifecycle?: LifecycleFilter
  deleted_at?: string | null
  purge_after?: string | null
  retention_days?: number | null
  duplicated_from_id: string | null
  updated_at: string | null
  created_at: string | null
}

export interface ExamTemplateAsset {
  id: string
  template_id: string
  artifact_id: string | null
  asset_kind: TemplateAssetKind
  label: string | null
  metadata_json: Record<string, unknown>
}

export interface TemplatePreview {
  template: ExamTemplate
  assets: ExamTemplateAsset[]
}

export interface TemplateListResponse {
  items: ExamTemplate[]
}

export interface CreateTemplateInput {
  name: string
  code: string
  description?: string | null
  design_json?: PageDesign
  schema_version?: number
  branding_locked?: boolean
}

export interface DuplicateTemplateInput {
  name?: string
  code?: string
}

/** Paper dimensions in millimetres (portrait). Legal is the US legal size. */
export const PAPER_DIMENSIONS: Record<PaperSize, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  A3: { width: 297, height: 420 },
  LEGAL: { width: 216, height: 356 },
}

export const PAPER_SIZES: PaperSize[] = ['A4', 'A3', 'LEGAL']

export function normalisePaperSize(value: unknown): PaperSize {
  const upper = String(value ?? '').toUpperCase()
  return (PAPER_SIZES as string[]).includes(upper) ? (upper as PaperSize) : 'A4'
}

export function normaliseOrientation(value: unknown): PaperOrientation {
  return String(value ?? '').toLowerCase() === 'landscape' ? 'landscape' : 'portrait'
}

/** The height/width ratio a thumbnail should use for this design. */
export function paperAspect(design: PageDesign | undefined): number {
  const size = normalisePaperSize(design?.page?.size)
  const orientation = normaliseOrientation(design?.page?.orientation)
  const dims = PAPER_DIMENSIONS[size]
  const ratio = dims.height / dims.width
  return orientation === 'landscape' ? 1 / ratio : ratio
}

/** Derive a safe, unique-ish template code from a name. */
export function slugifyCode(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export function formatUpdated(iso: string | null | undefined): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export type TemplateScope = 'all' | 'standard' | 'institution'

export interface TemplateFilter {
  search: string
  scope: TemplateScope
  audience?: ExamAudience | 'all'
  level?: string | 'all'
}

/** Client-side search + scope filter (the list API has no query params). */
export function filterTemplates(
  templates: ExamTemplate[],
  { search, scope, audience, level }: TemplateFilter,
): ExamTemplate[] {
  const needle = search.trim().toLowerCase()
  return templates.filter((template) => {
    if (scope === 'standard' && !template.is_system) return false
    if (scope === 'institution' && template.is_system) return false
    const meta = templateMeta(template)
    if (audience && audience !== 'all' && meta.audience !== audience) return false
    if (level && level !== 'all' && meta.level !== level) return false
    if (!needle) return true
    return (
      template.name.toLowerCase().includes(needle) ||
      template.code.toLowerCase().includes(needle) ||
      (template.description ?? '').toLowerCase().includes(needle)
    )
  })
}

/** Read the optional Phase E classification from a template's design. */
export function templateMeta(template: ExamTemplate): {
  audience: string
  level: string
  tags: string[]
} {
  const meta = template.design_json?.meta
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return { audience: '', level: '', tags: [] }
  }
  const record = meta as Record<string, unknown>
  return {
    audience: typeof record.audience === 'string' ? record.audience : '',
    level: typeof record.level === 'string' ? record.level : '',
    tags: Array.isArray(record.tags)
      ? record.tags.filter((tag): tag is string => typeof tag === 'string')
      : [],
  }
}

/**
 * Standard-template audiences that are temporarily hidden from the Paper
 * Templates library and the paper template pickers. Remove `'school'` to bring
 * the School starters back — nothing is deleted and institution templates of
 * every audience are unaffected.
 */
export const HIDDEN_STANDARD_AUDIENCES: ExamAudience[] = ['school']

/** True when a platform standard template is temporarily hidden from the UI. */
export function isTemplateHiddenFromUi(template: ExamTemplate): boolean {
  if (!template.is_system) return false
  return HIDDEN_STANDARD_AUDIENCES.includes(templateMeta(template).audience as ExamAudience)
}

/** Drop temporarily hidden standard templates from a display/selection list. */
export function visibleTemplates(templates: ExamTemplate[]): ExamTemplate[] {
  return templates.filter((template) => !isTemplateHiddenFromUi(template))
}

/**
 * Examination statuses that remain selectable in the review workspace. This API
 * has no separate trash state for examinations — `archived` is the retired
 * status — so an allowlist keeps drafts/published and drops archived (and any
 * unexpected status) from the examination filter.
 */
export const AVAILABLE_EXAMINATION_STATUSES: ExaminationStatus[] = ['draft', 'published']

/** Drop archived (and any non-selectable) examinations from a filter list. */
export function availableExaminations(examinations: Examination[]): Examination[] {
  return examinations.filter((exam) => AVAILABLE_EXAMINATION_STATUSES.includes(exam.status))
}

/** Read a human error message out of an Axios error, backend detail included.
 *
 * The exam module's `_fail` helper nests code/message under `detail`, but the
 * app's global HTTP exception handler flattens it to a top-level
 * `{ error_code, message }` body, so both shapes are accepted.
 */
export function apiErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  const data = (error as { response?: { data?: unknown } })?.response?.data as
    | { detail?: unknown; message?: unknown }
    | undefined
  const detail = data?.detail
  if (typeof detail === 'string') return detail
  if (detail && typeof detail === 'object' && 'message' in detail) {
    return String((detail as { message: unknown }).message)
  }
  if (data && typeof data.message === 'string' && data.message) return data.message
  const message = (error as { message?: unknown })?.message
  return typeof message === 'string' && message ? message : fallback
}

/** HTTP status from an Axios error, when there is one. */
export function apiErrorStatus(error: unknown): number | null {
  const status = (error as { response?: { status?: unknown } })?.response?.status
  return typeof status === 'number' ? status : null
}

/** Backend `error_code` from a structured body (nested `detail` or flat), when there is one. */
export function apiErrorCode(error: unknown): string | null {
  const data = (error as { response?: { data?: unknown } })?.response?.data as
    | { detail?: unknown; error_code?: unknown }
    | undefined
  const detail = data?.detail
  if (detail && typeof detail === 'object' && 'error_code' in detail) {
    const code = (detail as { error_code?: unknown }).error_code
    return typeof code === 'string' ? code : null
  }
  if (typeof data?.error_code === 'string') return data.error_code
  return null
}

// ── Phase E: institution preferences and reusable blocks ──────────────

export type ExamAudience = 'school' | 'college'

/** One audience-specific examination field an institution can show/hide. */
export interface ExamFieldDef {
  key: string
  label: string
  visible: boolean
  required: boolean
}

/** A reusable header-row or canvas-element block stored per institution. */
export interface DesignBlock {
  name: string
  category?: string
  payload: Record<string, unknown>
}

export interface ExamPreferences {
  audiences: ExamAudience[]
  levels: string[]
  default_audience: string
  default_level: string
  field_schema: Record<string, unknown>
  hidden_question_types: string[]
  design_blocks: Record<string, DesignBlock>
}

export interface ExamPreferencesInput {
  default_audience?: string
  default_level?: string
  field_schema?: Record<string, unknown>
  hidden_question_types?: string[]
}

export interface DesignBlockInput {
  name: string
  category?: string | null
  payload: Record<string, unknown>
}

// ── Candidate groups and final paper selection ─────────────────────────

/**
 * One candidate group: every faculty candidate preparing one examination
 * subject. Mirrors `_group_out()` in the backend service.
 */
export interface CandidateGroup {
  id: string
  institution_id: string
  examination_id: string
  subject_name: string
  subject_code: string | null
  subject_key: string
  template_id: string | null
  created_by: string | null
  created_at: string | null
  updated_at: string | null
}

/** A row from `GET /exam-papers/groups` (group + counts/selection summary). */
export interface CandidateGroupListItem extends CandidateGroup {
  examination_name: string | null
  academic_year: string | null
  candidate_count: number
  has_final_selection: boolean
  final_selection_paper_id: string | null
  final_selection_faculty_user_id: string | null
}

export interface CandidateGroupListResult {
  items: CandidateGroupListItem[]
  total: number
}

/**
 * One independent faculty candidate inside a group. Mirrors
 * `_candidates_out()`: paper identity, faculty, assignment, submission,
 * review and selection state in one row.
 */
export interface ExamPaperCandidate {
  paper_id: string
  group_id: string
  examination_id: string
  paper_code: string
  title: string
  subject_name: string
  subject_code: string | null
  paper_status: PaperStatus
  current_version_no: number
  current_version_id: string | null
  current_version_status: VersionStatus | null
  assignment_id: string | null
  assignment_status: AssignmentStatus | null
  assigned_by: string | null
  deadline_at: string | null
  token_expires_at: string | null
  instructions: string | null
  has_assignment_token: boolean
  faculty_user_id: string | null
  faculty_name: string | null
  faculty_email: string | null
  submitted: boolean
  submitted_version_id: string | null
  submitted_version_no: number | null
  submitted_at: string | null
  submission_id: string | null
  submission_status: 'submitted' | 'locked' | null
  submission_content_hash: string | null
  review_status: ReviewStatus | null
  is_selected_final: boolean
  final_selection_id: string | null
  selected_at: string | null
  updated_at: string | null
}

export interface CandidateListResult {
  group_id: string
  items: ExamPaperCandidate[]
}

/**
 * One final-selection decision. The reference fields are authoritative; the
 * label fields are the Phase 4 enrichment for display.
 */
export interface FinalPaperSelection {
  id: string
  group_id: string
  examination_id: string
  subject_name: string
  subject_code: string | null
  paper_id: string
  version_id: string
  submission_id: string
  assignment_id: string
  faculty_user_id: string
  selected_by: string | null
  selected_at: string | null
  superseded_at: string | null
  is_active: boolean
  note: string | null
  paper_code: string | null
  paper_title: string | null
  paper_status: PaperStatus | null
  version_no: number | null
  version_status: VersionStatus | null
  content_hash: string | null
  submission_status: 'submitted' | 'locked' | null
  submission_content_hash: string | null
  submitted_at: string | null
  assignment_status: AssignmentStatus | null
  faculty_name: string | null
  faculty_email: string | null
  selected_by_name: string | null
}

/** Current selection plus the full superseded history. */
export interface FinalSelectionState {
  group_id: string
  current: FinalPaperSelection | null
  history: FinalPaperSelection[]
}

/** Response of POST final-selection (select or replace). */
export interface SelectFinalPaperResult extends FinalSelectionState {
  created: boolean
  replaced_selection_id: string | null
}

/** `GET /exam-papers/groups/{id}`: group + candidates + selection. */
export interface CandidateGroupDetail extends CandidateGroup {
  examination_name: string | null
  academic_year: string | null
  candidates: ExamPaperCandidate[]
  final_selection: FinalSelectionState
}

export interface CreateCandidateGroupInput {
  examination_id: string
  subject_name: string
  subject_code?: string | null
  template_id?: string | null
}

export interface CreateCandidateGroupResult extends CandidateGroup {
  /** False when an existing group was reused (idempotent create). */
  created: boolean
}

export interface AttachPaperToGroupInput {
  paper_id: string
}

export interface CreateCandidateInput {
  faculty_user_id: string
  deadline_at?: string | null
  token_expires_at?: string | null
  instructions?: string | null
}

/**
 * Response of `POST /groups/{id}/candidates`: the new paper summary plus its
 * first draft/assignment. The raw assignment token is exposed once here.
 */
export interface CreateCandidateResult extends ExamPaperSummary {
  group_id: string
  version_id: string
  assignment_id: string
  faculty_user_id: string
  assignment_token: string
}

export interface SelectFinalPaperInput {
  paper_id: string
  version_id: string
  note?: string | null
}

export interface DetachCandidateResult extends ExamPaperSummary {
  detached: true
}

export type CandidateGroupFilters = Partial<{
  examination_id: string
  subject: string
}>
