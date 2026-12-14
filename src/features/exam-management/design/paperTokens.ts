/**
 * Paper header tokens.
 *
 * The template header/footer can contain `{token}` placeholders that resolve to
 * the examination and paper currently being rendered. This keeps the header
 * bound to Examination Setup instead of duplicating values in the template.
 *
 * The server's PDF renderer applies the same tokens (see pdf_renderer.py), so
 * the live preview and the generated PDF stay identical.
 */
import { examDateShortLabel, migrateHeaderCode, type TemplateDesign } from './designSchema'

export { migrateHeaderCode }

export interface PaperTokenContext {
  subject_code: string
  subject_name: string
  regulation: string
  exam_code: string
  exam_name: string
  date: string
  time: string
  duration: string
  max_marks: string
  course: string
  paper_code: string
  title: string
  academic_year: string
  semester: string
  category: string
}

export const EMPTY_TOKEN_CONTEXT: PaperTokenContext = {
  subject_code: '',
  subject_name: '',
  regulation: '',
  exam_code: '',
  exam_name: '',
  date: '',
  time: '',
  duration: '',
  max_marks: '',
  course: '',
  paper_code: '',
  title: '',
  academic_year: '',
  semester: '',
  category: '',
}

/** Tokens surfaced in the designer so authors know what they can insert. */
export const PAPER_TOKENS: Array<{ token: string; label: string }> = [
  { token: '{subject_code}', label: 'Subject code' },
  { token: '{subject_name}', label: 'Subject name' },
  { token: '{regulation}', label: 'Regulation' },
  { token: '{date}', label: 'Examination date' },
  { token: '{time}', label: 'Start time' },
  { token: '{duration}', label: 'Duration' },
  { token: '{max_marks}', label: 'Maximum marks' },
  { token: '{course}', label: 'Course / semester' },
  { token: '{exam_code}', label: 'Examination code' },
  { token: '{exam_name}', label: 'Examination name' },
  { token: '{paper_code}', label: 'Paper code' },
  { token: '{academic_year}', label: 'Academic year' },
  { token: '{semester}', label: 'Semester' },
]

const TOKEN_PATTERN = /\{([a-z_]+)\}/g

/** Replace known `{tokens}`; unknown ones (e.g. `{page}`) are left intact. */
export function resolvePaperTokens(text: string, context: PaperTokenContext): string {
  if (!text || text.indexOf('{') === -1) return text
  return text.replace(TOKEN_PATTERN, (match, key: string) =>
    key in context ? context[key as keyof PaperTokenContext] : match,
  )
}

interface TokenExamination {
  code?: string | null
  name?: string | null
  academic_year?: string | null
  semester?: string | null
  category?: string | null
  course_code?: string | null
  starts_on?: string | null
  settings_json?: Record<string, unknown> | null
}

interface TokenPaper {
  subject_name?: string | null
  subject_code?: string | null
  paper_code?: string | null
  title?: string | null
}

function durationLabel(settings: Record<string, unknown> | null | undefined): string {
  const raw = settings?.duration_minutes
  const minutes = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10)
  if (!Number.isFinite(minutes) || minutes <= 0) return ''
  return minutes % 60 === 0 ? `${minutes / 60} hours` : `${minutes} minutes`
}

function label(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'string') return value.trim()
  return ''
}

/** Build the token context from the examination and its paper. */
export function buildPaperTokenContext(
  examination: TokenExamination | null | undefined,
  paper: TokenPaper | null | undefined,
): PaperTokenContext {
  const settings = (examination?.settings_json ?? {}) as Record<string, unknown>
  return {
    subject_code: label(paper?.subject_code),
    subject_name: label(paper?.subject_name),
    regulation: label(settings.regulation),
    exam_code: label(examination?.code),
    exam_name: label(examination?.name),
    date: examination?.starts_on ? examDateShortLabel(examination.starts_on) : '',
    time: label(settings.start_time),
    duration: durationLabel(settings),
    max_marks: label(settings.max_marks),
    course: label(examination?.semester) || label(examination?.course_code),
    paper_code: label(paper?.paper_code),
    title: label(paper?.title),
    academic_year: label(examination?.academic_year),
    semester: label(examination?.semester),
    category: label(examination?.category),
  }
}

function resolveBlockText(block: { text?: string } | undefined, context: PaperTokenContext): void {
  if (block && typeof block.text === 'string') {
    block.text = resolvePaperTokens(block.text, context)
  }
}

/**
 * Return a copy of the design with tokens resolved and the exam details block
 * populated from the examination/paper. Used for rendering a real paper; the
 * stored template design is never mutated.
 */
export function applyPaperTokens(
  design: TemplateDesign,
  context: PaperTokenContext,
): TemplateDesign {
  const next = JSON.parse(JSON.stringify(design)) as TemplateDesign

  resolveBlockText(next.header.left_text, context)
  resolveBlockText(next.header.right_text, context)
  if (next.header.institution) {
    next.header.institution.name = resolvePaperTokens(next.header.institution.name, context)
    next.header.institution.details = resolvePaperTokens(next.header.institution.details, context)
  }
  resolveBlockText(next.footer.left_text, context)
  resolveBlockText(next.footer.center_text, context)
  resolveBlockText(next.footer.right_text, context)
  next.footer.page_number.format = resolvePaperTokens(next.footer.page_number.format, context)

  const exam = next.exam
  exam.subject_name = context.subject_name || exam.subject_name
  exam.subject_code = context.subject_code || exam.subject_code
  exam.date = context.date || exam.date
  exam.time = context.time || exam.time
  exam.duration = context.duration || exam.duration
  exam.max_marks = context.max_marks || exam.max_marks
  exam.course = context.course || exam.course
  exam.date = resolvePaperTokens(exam.date, context)
  exam.time = resolvePaperTokens(exam.time, context)
  exam.subject_name = resolvePaperTokens(exam.subject_name, context)
  exam.subject_code = resolvePaperTokens(exam.subject_code, context)
  exam.course = resolvePaperTokens(exam.course, context)
  exam.duration = resolvePaperTokens(exam.duration, context)
  exam.max_marks = resolvePaperTokens(exam.max_marks, context)

  const hasExamValues = [
    exam.date,
    exam.time,
    exam.subject_name,
    exam.subject_code,
    exam.course,
    exam.duration,
    exam.max_marks,
  ].some((value) => typeof value === 'string' && value.trim().length > 0)
  if (hasExamValues) exam.enabled = true

  for (const section of next.sections) {
    section.title = resolvePaperTokens(section.title, context)
  }

  return next
}
