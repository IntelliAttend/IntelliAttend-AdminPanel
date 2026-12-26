/**
 * Authored paper content: sections, questions, numbering, marks and the
 * conversion to/from the Phase 3 draft API.
 *
 * The backend stores questions flat, with `choice_group` marking alternatives
 * and `content_json` holding the rich document. This module keeps a nested
 * editing model (subquestions are children) and serialises it into that flat
 * shape. Relationships that the backend has no column for live in the authored
 * document under `_ia` (IntelliAttend metadata), never in invented API fields.
 */
import type { JSONContent } from '@tiptap/core'
import type {
  ExamPaper,
  PaperDetail,
  PaperQuestionRecord,
  PaperQuestionTypeApi,
  PaperSectionRecord,
} from '../types'
import { type TemplateDesign } from './designSchema'
import { findNode, stripRuntimeAttrs } from './contentNodes'
import {
  QUESTION_KIND_OPTIONS,
  apiTypeForKind,
  kindHasOptions,
  normaliseKind,
  optionsMode,
  type QuestionKindId,
} from './questionKinds'

/** Kept as an alias so existing imports keep compiling. */
export type PaperQuestionKind = QuestionKindId

export { QUESTION_KIND_OPTIONS }

export type Difficulty = '' | 'easy' | 'medium' | 'hard'

/** How a parent question's marks cell is displayed in the paper. */
export type QuestionMarksMode = 'own' | 'children_sum' | 'children_list' | 'none'

export interface McqOption {
  id: string
  text: string
  is_correct: boolean
  /** Optional picture option, stored by artifact id (never a signed URL). */
  artifact_id?: string | null
  /** Optional short label shown before the option text. */
  label?: string
}

/** Metadata carried inside `content_json._ia`; ignored by the renderer. */
export interface QuestionMeta {
  client_ref: string
  parent_ref?: string | null
  /** Semantic kind chosen in the editor; `question_type` stays the coarse API bucket. */
  kind?: PaperQuestionKind
  format?: 'practical'
  /** Combined-marks display mode for parents with subquestions. */
  marks_mode?: QuestionMarksMode
  /** Bloom's cognitive level (e.g. L1..L6) shown in tabular papers. */
  bcll?: string
  /** Course outcome label (e.g. CO-I). */
  co?: string
}

export type PaperDoc = JSONContent & { _ia?: QuestionMeta }

export interface PaperQuestionDraft {
  clientId: string
  kind: PaperQuestionKind
  content: JSONContent
  options: McqOption[]
  marks: number
  difficulty: Difficulty
  choiceGroup: string | null
  choiceLabel: string | null
  /** Bloom's cognitive level for tabular papers (e.g. L4). */
  bcll: string
  /** Course outcome label for tabular papers (e.g. CO-I). */
  co: string
  /** Combined-marks display mode when the question has subquestions. */
  marksMode: QuestionMarksMode
  children: PaperQuestionDraft[]
  collapsed: boolean
}

export interface PaperSectionDraft {
  clientId: string
  title: string
  instructions: string
  /** Attempt policy / mark formula / page limit. Optional for old drafts. */
  metadata?: SectionMetadata
  questions: PaperQuestionDraft[]
  subsections: PaperSectionDraft[]
  collapsed: boolean
}

/** Section rules that are stored separately from the printed title. */
export interface SectionMetadata {
  marks?: {
    display?: boolean
    total?: number
    formula?: string
    /** Marks awarded per question; the editor multiplies it by `question_count`. */
    per_question?: number
    /** Number of questions the section's marks total covers. */
    question_count?: number
    label?: string
    alignment?: 'left' | 'center' | 'right'
  }
  attempt?: {
    enabled?: boolean
    answer_count?: number
    total_count?: number
    marks_awarded?: number
    label?: string
  }
  page_limit?: {
    value?: number
    unit?: 'page' | 'pages' | 'word' | 'words'
  }
  [key: string]: unknown
}

export interface PaperMarks {
  perSection: Record<string, number>
  total: number
  sectionCount: number
  questionCount: number
  choiceGroups: number
}

export type PaperIssueLevel = 'error' | 'warning'

export interface PaperIssue {
  id: string
  level: PaperIssueLevel
  message: string
  sectionId?: string
  questionId?: string
}

export function newId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `${prefix}_${random}`
}

export function emptyDoc(): JSONContent {
  return { type: 'doc', content: [{ type: 'paragraph' }] }
}

/** Build a simple paragraph document from plain text (inline preview editing). */
export function docFromText(text: string): JSONContent {
  const lines = text.split(/\r?\n/)
  return {
    type: 'doc',
    content: lines.map((line) =>
      line.trim().length > 0
        ? { type: 'paragraph', content: [{ type: 'text', text: line }] }
        : { type: 'paragraph' },
    ),
  }
}

export function createQuestion(overrides: Partial<PaperQuestionDraft> = {}): PaperQuestionDraft {
  return {
    clientId: newId('q'),
    kind: 'descriptive',
    content: emptyDoc(),
    options: [],
    marks: 1,
    difficulty: '',
    choiceGroup: null,
    choiceLabel: null,
    bcll: '',
    co: '',
    marksMode: 'none',
    children: [],
    collapsed: false,
    ...overrides,
  }
}

export function createSection(index: number, overrides: Partial<PaperSectionDraft> = {}): PaperSectionDraft {
  return {
    clientId: newId('s'),
    title: `Section ${sectionLetter(index)}`,
    instructions: '',
    metadata: {},
    questions: [createQuestion()],
    subsections: [],
    collapsed: false,
    ...overrides,
  }
}

export function newGroupId(): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  // Backend `choice_group` is capped at 36 characters.
  return random.slice(0, 36)
}

export function sectionLetter(index: number): string {
  let label = ''
  let n = index
  do {
    label = String.fromCharCode(65 + (n % 26)) + label
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return label
}

export function choiceLetter(index: number): string {
  return String.fromCharCode(97 + (index % 26))
}

// ── Content helpers ────────────────────────────────────────────────────

export function docHasContent(doc: JSONContent | null | undefined): boolean {
  if (!doc) return false
  const inspect = (node: JSONContent): boolean => {
    if (typeof node.text === 'string' && node.text.trim().length > 0) return true
    if (node.type === 'image' || node.type === 'inlineMath' || node.type === 'blockMath') return true
    if (node.type === 'table') return true
    // Structured answer content counts even when it contains no prose.
    if (
      node.type === 'iaImage' ||
      node.type === 'iaBlank' ||
      node.type === 'iaMatching' ||
      node.type === 'iaOrdering' ||
      node.type === 'iaPictureGrid' ||
      node.type === 'iaLabelDiagram' ||
      node.type === 'iaAnswerLines' ||
      node.type === 'iaAnswerBox' ||
      node.type === 'iaTraceRow' ||
      node.type === 'iaDrawFrame' ||
      node.type === 'iaStimulus'
    ) {
      return true
    }
    return (node.content ?? []).some(inspect)
  }
  return inspect(doc)
}

export function docToText(doc: JSONContent | null | undefined): string {
  if (!doc) return ''
  const parts: string[] = []
  const push = (value: unknown) => {
    if (typeof value === 'string' && value.trim()) parts.push(value.trim())
  }
  const walk = (node: JSONContent) => {
    const attrs = (node.attrs ?? {}) as Record<string, unknown>
    if (node.type === 'inlineMath' || node.type === 'blockMath') {
      const latex = attrs.latex
      if (typeof latex === 'string' && latex) parts.push(`$${latex}$`)
    }
    if (node.type === 'iaBlank') push(attrs.hint ?? '________')
    if (node.type === 'iaMatching') {
      for (const key of ['left', 'right']) {
        const list = attrs[key]
        if (!Array.isArray(list)) continue
        for (const item of list as { text?: unknown }[]) push(item?.text)
      }
    }
    if (node.type === 'iaOrdering') {
      const list = attrs.items
      if (Array.isArray(list)) for (const item of list as { text?: unknown }[]) push(item?.text)
    }
    if (node.type === 'iaPictureGrid') {
      const list = attrs.items
      if (Array.isArray(list)) for (const item of list as { caption?: unknown }[]) push(item?.caption)
    }
    if (node.type === 'iaLabelDiagram') {
      const list = attrs.labels
      if (Array.isArray(list)) for (const item of list as { text?: unknown }[]) push(item?.text)
    }
    if (node.type === 'iaTraceRow') push(attrs.text)
    if (node.type === 'iaStimulus') push(attrs.title)
    if (node.type === 'iaAnswerLines') push(attrs.label)
    if (node.type === 'iaAnswerBox') push(attrs.label)
    if (typeof node.text === 'string') parts.push(node.text)
    if (node.type === 'paragraph' || node.type === 'listItem' || node.type === 'tableRow') {
      if (parts.length > 0 && !parts[parts.length - 1].endsWith(' ')) parts.push(' ')
    }
    ;(node.content ?? []).forEach(walk)
  }
  walk(doc)
  return parts.join('').replace(/\s+/g, ' ').trim()
}

// ── Tree walking ───────────────────────────────────────────────────────

export function allSections(sections: PaperSectionDraft[]): PaperSectionDraft[] {
  const out: PaperSectionDraft[] = []
  const walk = (list: PaperSectionDraft[]) => {
    for (const section of list) {
      out.push(section)
      walk(section.subsections)
    }
  }
  walk(sections)
  return out
}

export function findSection(
  sections: PaperSectionDraft[],
  clientId: string,
): PaperSectionDraft | null {
  return allSections(sections).find((section) => section.clientId === clientId) ?? null
}

export function allQuestions(sections: PaperSectionDraft[]): PaperQuestionDraft[] {
  const out: PaperQuestionDraft[] = []
  for (const section of allSections(sections)) {
    const walk = (list: PaperQuestionDraft[]) => {
      for (const question of list) {
        out.push(question)
        walk(question.children)
      }
    }
    walk(section.questions)
  }
  return out
}

// ── Numbering ──────────────────────────────────────────────────────────

/**
 * Continuous numbering across the whole paper. Alternatives that share a
 * `choiceGroup` share one number (classic model); with `choiceNumbering:
 * 'sequential'` each alternative gets its own number, as register-style
 * university papers print them. Subquestions become `3(a)`, `3(b)`.
 */
export function numberQuestions(
  sections: PaperSectionDraft[],
  choiceNumbering: 'shared' | 'sequential' = 'shared',
): Map<string, string> {
  const numbers = new Map<string, string>()
  let counter = 0

  const numberList = (list: PaperQuestionDraft[], parentNumber: string | null) => {
    const groupNumbers = new Map<string, string>()
    let childIndex = 0
    for (const question of list) {
      let label: string
      if (parentNumber === null) {
        if (
          choiceNumbering === 'shared' &&
          question.choiceGroup &&
          groupNumbers.has(question.choiceGroup)
        ) {
          label = groupNumbers.get(question.choiceGroup) as string
        } else {
          counter += 1
          label = String(counter)
          if (question.choiceGroup) groupNumbers.set(question.choiceGroup, label)
        }
      } else {
        // Subquestions always advance their letter: internal choice between two
        // sub-parts prints them as (a) and (b), never a duplicated letter.
        childIndex += 1
        label = `${parentNumber}(${choiceLetter(childIndex - 1)})`
      }
      numbers.set(question.clientId, label)
      if (question.children.length > 0) numberList(question.children, label)
    }
  }

  for (const section of allSections(sections)) {
    numberList(section.questions, null)
  }
  return numbers
}

// ── Marks ──────────────────────────────────────────────────────────────

/**
 * Normalise a marks field typed by hand to a non-negative integer, or
 * `undefined` for blank, negative or non-numeric input. Callers use the
 * `undefined` result to show a blank total instead of a misleading zero.
 */
export function normaliseMarksCount(
  value: number | string | undefined | null,
): number | undefined {
  if (value === undefined || value === null) return undefined
  const text = typeof value === 'string' ? value.trim() : value
  if (text === '') return undefined
  const number = typeof text === 'number' ? text : Number(text)
  if (!Number.isFinite(number) || number < 0) return undefined
  return Math.min(10000, Math.floor(number))
}

/**
 * Recover the two factors from a legacy manual equation such as
 * "5 × 4 = 20" or "5x4=20", so an older draft opens with its fields filled in.
 */
export function parseSectionMarksFormula(formula: string | undefined | null): {
  perQuestion?: number
  questionCount?: number
} {
  if (!formula) return {}
  const match = /\b(\d+)\s*[x×*]\s*(\d+)\b/i.exec(formula)
  if (!match) return {}
  const perQuestion = Number(match[1])
  const questionCount = Number(match[2])
  if (!Number.isFinite(perQuestion) || !Number.isFinite(questionCount)) return {}
  return { perQuestion, questionCount }
}

/**
 * The section award: marks per question × number of questions. `undefined`
 * until both factors are valid integers.
 */
export function sectionMarksProduct(
  perQuestion: number | string | undefined | null,
  questionCount: number | string | undefined | null,
): number | undefined {
  const per = normaliseMarksCount(perQuestion)
  const count = normaliseMarksCount(questionCount)
  if (per === undefined || count === undefined) return undefined
  return per * count
}

/** The printed equation "5 × 4 = 20", or '' until both factors are valid. */
export function sectionMarksEquation(
  perQuestion: number | string | undefined | null,
  questionCount: number | string | undefined | null,
): string {
  const per = normaliseMarksCount(perQuestion)
  const count = normaliseMarksCount(questionCount)
  const total = sectionMarksProduct(per, count)
  if (per === undefined || count === undefined || total === undefined) return ''
  return `${per} × ${count} = ${total}`
}

/** One answered question, or the sum of its subquestions. */
export function itemMarks(question: PaperQuestionDraft): number {
  if (question.children.length > 0) return listEffectiveMarks(question.children)
  return Math.max(0, Number(question.marks) || 0)
}

/** Sum siblings, counting a choice group once (its largest alternative). */
export function listEffectiveMarks(questions: PaperQuestionDraft[]): number {
  const groups = new Map<string, number>()
  let total = 0
  for (const question of questions) {
    const marks = itemMarks(question)
    if (question.choiceGroup) {
      groups.set(question.choiceGroup, Math.max(groups.get(question.choiceGroup) ?? 0, marks))
    } else {
      total += marks
    }
  }
  for (const marks of groups.values()) total += marks
  return total
}

export function sectionMarks(section: PaperSectionDraft): number {
  const subsectionTotal = section.subsections.reduce(
    (sum, child) => sum + sectionMarks(child),
    0,
  )
  const attempt = section.metadata?.attempt
  const base = listEffectiveMarks(section.questions)
  if (attempt?.enabled) {
    if (typeof attempt.marks_awarded === 'number') {
      return Math.max(0, attempt.marks_awarded) + subsectionTotal
    }
    const marks = section.questions.map(itemMarks)
    const uniform = marks.length > 0 && marks.every((value) => value === marks[0])
    if (uniform) {
      const count =
        typeof attempt.answer_count === 'number' ? attempt.answer_count : marks.length
      return Math.max(0, count) * marks[0] + subsectionTotal
    }
    // Non-uniform attempt sections need an explicit award; fall back to the
    // printed total until the teacher sets one.
    return base + subsectionTotal
  }
  return base + subsectionTotal
}

/**
 * The marks cell for a parent question, honouring its combined-marks mode:
 * `children_list` prints `[5+5]`, `children_sum` prints `[10]`, `own` prints
 * the parent's own marks and `none` leaves the cell blank.
 */
export function combinedMarksLabel(question: PaperQuestionDraft): string {
  if (question.children.length === 0) return String(Math.max(0, Number(question.marks) || 0))
  const childMarks = question.children.map(itemMarks)
  switch (question.marksMode) {
    case 'children_list':
      return `[${childMarks.join('+')}]`
    case 'children_sum':
      return `[${childMarks.reduce((sum, value) => sum + value, 0)}]`
    case 'own':
      return String(Math.max(0, Number(question.marks) || 0))
    default:
      return ''
  }
}

export function paperMarks(sections: PaperSectionDraft[]): PaperMarks {
  const perSection: Record<string, number> = {}
  for (const section of allSections(sections)) {
    perSection[section.clientId] = sectionMarks(section)
  }
  const groups = new Set<string>()
  let questionCount = 0
  for (const question of allQuestions(sections)) {
    questionCount += 1
    if (question.choiceGroup) groups.add(question.choiceGroup)
  }
  return {
    perSection,
    total: sections.reduce((sum, section) => sum + sectionMarks(section), 0),
    sectionCount: allSections(sections).length,
    questionCount,
    choiceGroups: groups.size,
  }
}

// ── Validation ─────────────────────────────────────────────────────────

function nonEmptyOptions(question: PaperQuestionDraft) {
  return question.options.filter(
    (option) => option.text.trim().length > 0 || Boolean(option.artifact_id),
  )
}

function itemCount(value: unknown): number {
  if (!Array.isArray(value)) return 0
  return value.filter((item) => {
    if (!item || typeof item !== 'object') return false
    const record = item as Record<string, unknown>
    return (
      (typeof record.text === 'string' && record.text.trim().length > 0) ||
      (typeof record.caption === 'string' && record.caption.trim().length > 0) ||
      (typeof record.artifact_id === 'string' && record.artifact_id.length > 0)
    )
  }).length
}

/**
 * Structural checks derived from registry capability flags. Adding a type with
 * the same flags automatically gets the same validation; nothing here tests an
 * id directly.
 */
function checkQuestionBody(
  question: PaperQuestionDraft,
  number: string,
  section: PaperSectionDraft,
): PaperIssue[] {
  const issues: PaperIssue[] = []
  const base = { sectionId: section.clientId, questionId: question.clientId }
  const mode = optionsMode(question.kind)
  if (mode) {
    const options = nonEmptyOptions(question)
    if (options.length < 2) {
      issues.push({
        id: `mcq-options-${question.clientId}`,
        level: 'warning',
        message: `Question ${number} needs at least two options.`,
        ...base,
      })
    }
    if (!options.some((option) => option.is_correct)) {
      issues.push({
        id: `mcq-answer-${question.clientId}`,
        level: 'warning',
        message: `Question ${number} has no correct option marked.`,
        ...base,
      })
    }
  }

  if (question.kind === 'fill_blanks' && !findNode(question.content, 'iaBlank')) {
    issues.push({
      id: `blanks-${question.clientId}`,
      level: 'warning',
      message: `Question ${number} has no blank to complete.`,
      ...base,
    })
  }

  if (question.kind === 'matching' || question.kind === 'picture_matching') {
    const node = findNode(question.content, 'iaMatching')
    const attrs = (node?.attrs ?? {}) as Record<string, unknown>
    if (!node || (itemCount(attrs.left) < 2 && itemCount(attrs.right) < 2)) {
      issues.push({
        id: `matching-${question.clientId}`,
        level: 'warning',
        message: `Question ${number} needs at least two matching pairs.`,
        ...base,
      })
    }
  }

  if (question.kind === 'sequencing') {
    const node = findNode(question.content, 'iaOrdering')
    const attrs = (node?.attrs ?? {}) as Record<string, unknown>
    if (!node || itemCount(attrs.items) < 2) {
      issues.push({
        id: `ordering-${question.clientId}`,
        level: 'warning',
        message: `Question ${number} needs at least two items to arrange.`,
        ...base,
      })
    }
  }

  if (
    question.kind === 'picture_identification' ||
    question.kind === 'picture_matching' ||
    question.kind === 'picture_grid'
  ) {
    const node = findNode(question.content, 'iaPictureGrid')
    const attrs = (node?.attrs ?? {}) as Record<string, unknown>
    if (!node || itemCount(attrs.items) < 1) {
      issues.push({
        id: `picture-${question.clientId}`,
        level: 'warning',
        message: `Question ${number} needs at least one picture.`,
        ...base,
      })
    }
  }

  if (question.kind === 'label_diagram') {
    const node = findNode(question.content, 'iaLabelDiagram')
    const attrs = (node?.attrs ?? {}) as Record<string, unknown>
    const hasImage = typeof attrs.artifact_id === 'string' && attrs.artifact_id.length > 0
    if (!node || (!hasImage && itemCount(attrs.labels) < 1)) {
      issues.push({
        id: `label-${question.clientId}`,
        level: 'warning',
        message: `Question ${number} needs a diagram or at least one label.`,
        ...base,
      })
    }
  }

  if (question.kind === 'trace_write' || question.kind === 'pattern_completion') {
    const node = findNode(question.content, 'iaTraceRow')
    const attrs = (node?.attrs ?? {}) as Record<string, unknown>
    if (!node || !String(attrs.text ?? '').trim()) {
      issues.push({
        id: `trace-${question.clientId}`,
        level: 'warning',
        message: `Question ${number} needs text to trace.`,
        ...base,
      })
    }
  }

  if (
    question.kind === 'comprehension' ||
    question.kind === 'case_study' ||
    question.kind === 'source_based' ||
    question.kind === 'data_case'
  ) {
    const node = findNode(question.content, 'iaStimulus')
    const attrs = (node?.attrs ?? {}) as Record<string, unknown>
    const hasImage = typeof attrs.artifact_id === 'string' && attrs.artifact_id.length > 0
    if (!node) {
      issues.push({
        id: `stimulus-${question.clientId}`,
        level: 'warning',
        message: `Question ${number} needs a stimulus passage.`,
        ...base,
      })
    } else if (!hasImage && !docToText(node).trim()) {
      issues.push({
        id: `stimulus-${question.clientId}`,
        level: 'warning',
        message: `Question ${number} has an empty stimulus.`,
        ...base,
      })
    }
    if (question.children.length === 0) {
      issues.push({
        id: `stimulus-children-${question.clientId}`,
        level: 'warning',
        message: `Question ${number} has no linked subquestions.`,
        ...base,
      })
    }
  }

  return issues
}

export function validatePaper(
  sections: PaperSectionDraft[],
  maxMarks: number | null | undefined,
): PaperIssue[] {
  const issues: PaperIssue[] = []
  const numbers = numberQuestions(sections)

  if (sections.length === 0) {
    issues.push({ id: 'no-sections', level: 'error', message: 'Add at least one section.' })
    return issues
  }

  const checkQuestions = (list: PaperQuestionDraft[], section: PaperSectionDraft) => {
    const counts = new Map<string, number>()
    for (const question of list) {
      if (question.choiceGroup) {
        counts.set(question.choiceGroup, (counts.get(question.choiceGroup) ?? 0) + 1)
      }
      const number = numbers.get(question.clientId) ?? '?'
      if (question.children.length > 0) {
        // A question with subquestions may be an internal choice: register
        // papers pair two multi-part questions with a single OR.
      } else {
        if (!docHasContent(question.content) && question.options.length === 0) {
          issues.push({
            id: `empty-${question.clientId}`,
            level: 'warning',
            message: `Question ${number} has no content.`,
            sectionId: section.clientId,
            questionId: question.clientId,
          })
        }
        if ((Number(question.marks) || 0) <= 0) {
          issues.push({
            id: `marks-${question.clientId}`,
            level: 'warning',
            message: `Question ${number} has no marks.`,
            sectionId: section.clientId,
            questionId: question.clientId,
          })
        }
        issues.push(...checkQuestionBody(question, number, section))
      }
      checkQuestions(question.children, section)
    }
    for (const [group, count] of counts) {
      if (count < 2) {
        issues.push({
          id: `choice-single-${group}`,
          level: 'warning',
          message: 'An internal choice needs at least two alternatives.',
          sectionId: section.clientId,
        })
      }
    }
  }

  for (const section of allSections(sections)) {
    if (section.questions.length === 0 && section.subsections.length === 0) {
      issues.push({
        id: `empty-section-${section.clientId}`,
        level: 'warning',
        message: `${section.title || 'A section'} has no questions.`,
        sectionId: section.clientId,
      })
    }
    checkQuestions(section.questions, section)

    const attempt = section.metadata?.attempt
    if (attempt?.enabled) {
      const printed = section.questions.length
      if (typeof attempt.answer_count === 'number' && attempt.answer_count > printed) {
        issues.push({
          id: `attempt-impossible-${section.clientId}`,
          level: 'error',
          message:
            `${section.title || 'A section'} asks candidates to answer ` +
            `${attempt.answer_count} of ${printed} printed questions.`,
          sectionId: section.clientId,
        })
      }
      if (typeof attempt.marks_awarded !== 'number') {
        const marks = section.questions.map(itemMarks)
        const uniform = marks.length > 0 && marks.every((value) => value === marks[0])
        if (!uniform) {
          issues.push({
            id: `attempt-nonuniform-${section.clientId}`,
            level: 'error',
            message:
              `${section.title || 'A section'} has an attempt policy but its ` +
              'questions carry different marks; set an awarded total.',
            sectionId: section.clientId,
          })
        }
      }
    }
  }

  const total = paperMarks(sections).total
  if (typeof maxMarks === 'number' && maxMarks > 0) {
    if (total > maxMarks) {
      issues.push({
        id: 'marks-exceeded',
        level: 'error',
        message: `Paper totals ${total} marks, above the examination maximum of ${maxMarks}.`,
      })
    } else if (total !== maxMarks) {
      issues.push({
        id: 'marks-mismatch',
        level: 'warning',
        message: `Paper totals ${total} marks; the examination maximum is ${maxMarks}.`,
      })
    }
  }

  return issues
}

/**
 * Issues that must be resolved before a paper can be submitted.
 *
 * Submission is stricter than saving a draft: empty questions, missing marks,
 * an internal choice with one alternative, an incomplete MCQ and any total
 * mismatch are all blocking, not merely advisory.
 */
export function submissionBlockers(
  sections: PaperSectionDraft[],
  maxMarks: number | null | undefined,
): PaperIssue[] {
  return validatePaper(sections, maxMarks).filter((issue) => {
    if (issue.id === 'no-sections') return true
    if (issue.id === 'marks-exceeded' || issue.id === 'marks-mismatch') return true
    if (issue.id.startsWith('empty-section')) return false
    return (
      issue.id.startsWith('empty-') ||
      issue.id.startsWith('marks-') ||
      issue.id.startsWith('choice-') ||
      issue.id.startsWith('mcq-') ||
      issue.id.startsWith('blanks-') ||
      issue.id.startsWith('matching-') ||
      issue.id.startsWith('ordering-') ||
      issue.id.startsWith('picture-') ||
      issue.id.startsWith('label-') ||
      issue.id.startsWith('trace-') ||
      issue.id.startsWith('stimulus-') ||
      issue.id.startsWith('attempt-')
    )
  })
}

// ── Draft serialisation ────────────────────────────────────────────────

export interface DraftPayload {
  sections: import('../types').DraftSectionInput[]
  questions: import('../types').DraftQuestionInput[]
}

export function toDraftPayload(
  sections: PaperSectionDraft[],
  choiceNumbering: 'shared' | 'sequential' = 'shared',
): DraftPayload {
  const numbers = numberQuestions(sections, choiceNumbering)
  const outSections: DraftPayload['sections'] = []
  const outQuestions: DraftPayload['questions'] = []
  let sectionOrder = 0
  let questionOrder = 0

  const pushQuestions = (
    list: PaperQuestionDraft[],
    sectionRef: string,
    parentClientId: string | null,
  ) => {
    for (const question of list) {
      const meta: QuestionMeta = {
        client_ref: question.clientId,
        parent_ref: parentClientId,
        kind: question.kind,
        ...(question.kind === 'practical' ? { format: 'practical' as const } : {}),
        ...(question.marksMode && question.marksMode !== 'none'
          ? { marks_mode: question.marksMode }
          : {}),
        ...(question.bcll.trim() ? { bcll: question.bcll.trim() } : {}),
        ...(question.co.trim() ? { co: question.co.trim() } : {}),
      }
      const apiType = apiTypeForKind(question.kind)
      const existingIa =
        question.content && typeof question.content === 'object' && '_ia' in question.content
          ? ((question.content as { _ia?: Record<string, unknown> })._ia ?? {})
          : {}
      outQuestions.push({
        section_ref: sectionRef,
        question_order: questionOrder++,
        question_number: numbers.get(question.clientId) ?? null,
        question_type: apiType as PaperQuestionTypeApi,
        content_json: {
          ...stripRuntimeAttrs(question.content),
          _ia: { ...existingIa, ...meta },
        },
        prompt_text: docToText(question.content),
        options_json: kindHasOptions(question.kind)
          ? question.options.map((option) => ({
              id: option.id,
              text: option.text,
              is_correct: option.is_correct,
              ...(option.artifact_id ? { artifact_id: option.artifact_id } : {}),
              ...(option.label ? { label: option.label } : {}),
            }))
          : null,
        marks: question.children.length > 0 ? 0 : Math.max(0, Number(question.marks) || 0),
        difficulty: question.difficulty || null,
        choice_group: question.choiceGroup,
        choice_label: question.choiceLabel,
      })
      pushQuestions(question.children, sectionRef, question.clientId)
    }
  }

  const pushSections = (list: PaperSectionDraft[], parentRef: string | null) => {
    for (const section of list) {
      outSections.push({
        ref: section.clientId,
        parent_ref: parentRef,
        title: section.title.trim() || 'Untitled section',
        instructions: section.instructions.trim() || null,
        section_order: sectionOrder++,
        marks_total: sectionMarks(section),
        metadata_json: section.metadata ?? {},
      })
      pushQuestions(section.questions, section.clientId, null)
      pushSections(section.subsections, section.clientId)
    }
  }

  pushSections(sections, null)
  return { sections: outSections, questions: outQuestions }
}

// ── Hydration from the API ─────────────────────────────────────────────

function asJsonContent(value: unknown): JSONContent {
  if (value && typeof value === 'object' && 'type' in (value as Record<string, unknown>)) {
    const clone = { ...(value as Record<string, unknown>) }
    delete clone._ia
    return clone as JSONContent
  }
  return emptyDoc()
}

function metaOf(record: PaperQuestionRecord): Partial<QuestionMeta> {
  const raw = record.content_json?._ia
  return raw && typeof raw === 'object' ? (raw as Partial<QuestionMeta>) : {}
}

function draftFromRecord(record: PaperQuestionRecord): PaperQuestionDraft {
  const meta = metaOf(record)
  const apiType = record.question_type
  const kind: PaperQuestionKind = normaliseKind(meta.kind, apiType, meta.format)
  const options = Array.isArray(record.options_json)
    ? record.options_json
        .filter((option): option is Record<string, unknown> => Boolean(option) && typeof option === 'object')
        .map((option, index) => ({
          id: typeof option.id === 'string' ? option.id : newId(`opt${index}`),
          text: typeof option.text === 'string' ? option.text : '',
          is_correct: option.is_correct === true,
          artifact_id: typeof option.artifact_id === 'string' ? option.artifact_id : null,
          ...(typeof option.label === 'string' ? { label: option.label } : {}),
        }))
    : []
  return {
    clientId: meta.client_ref || record.id,
    kind,
    content: asJsonContent(record.content_json),
    options,
    marks: Number(record.marks) || 0,
    difficulty: (record.difficulty as Difficulty) || '',
    choiceGroup: record.choice_group,
    choiceLabel: record.choice_label,
    bcll: typeof meta.bcll === 'string' ? meta.bcll : '',
    co: typeof meta.co === 'string' ? meta.co : '',
    marksMode:
      meta.marks_mode === 'own' ||
      meta.marks_mode === 'children_sum' ||
      meta.marks_mode === 'children_list'
        ? meta.marks_mode
        : 'none',
    children: [],
    collapsed: true,
  }
}

/**
 * Rebuild the nested editor model from the flat API response.
 *
 * Sections are returned in `section_order`, questions in `question_order`.
 * `_ia.parent_ref` / `_ia.client_ref` restore subquestion relationships; when
 * they are absent (a paper authored elsewhere) every question is top-level.
 */
export function hydratePaper(detail: Pick<PaperDetail, 'sections' | 'questions'>): PaperSectionDraft[] {
  const orderedSections = detail.sections
    .slice()
    .sort((a, b) => a.section_order - b.section_order)
  const sections: PaperSectionDraft[] = orderedSections.map((record: PaperSectionRecord) => ({
    clientId: record.id,
    title: record.title,
    instructions: record.instructions ?? '',
    metadata:
      record.metadata_json && typeof record.metadata_json === 'object'
        ? (record.metadata_json as SectionMetadata)
        : {},
    questions: [],
    subsections: [],
    collapsed: false,
  }))

  if (sections.length === 0) {
    return [createSection(0)]
  }

  const byId = new Map(sections.map((section) => [section.clientId, section]))
  const childIds = new Set<string>()
  for (const record of orderedSections) {
    if (!record.parent_section_id) continue
    const parent = byId.get(record.parent_section_id)
    const child = byId.get(record.id)
    if (parent && child) {
      parent.subsections.push(child)
      childIds.add(child.clientId)
    }
  }
  const topLevel = sections.filter((section) => !childIds.has(section.clientId))

  const orderedQuestions = detail.questions
    .slice()
    .sort((a, b) => a.question_order - b.question_order)
  const drafts = orderedQuestions.map(draftFromRecord)
  const byClientId = new Map(drafts.map((question) => [question.clientId, question]))

  orderedQuestions.forEach((record, index) => {
    const question = drafts[index]
    const parentRef = metaOf(record).parent_ref
    const parent = parentRef ? byClientId.get(parentRef) : null
    if (parent) {
      parent.children.push(question)
      return
    }
    const section = record.section_id ? byId.get(record.section_id) : undefined
    ;(section ?? topLevel[0]).questions.push(question)
  })

  return topLevel
}

/** Paper metadata summary used by the setup page. */
export function paperDefaults(paper: ExamPaper): { title: string; subject: string } {
  return { title: paper.title, subject: paper.subject_name }
}

// ── Preview pagination ─────────────────────────────────────────────────

export interface PreviewBlock {
  key: string
  kind: 'section' | 'instructions' | 'question' | 'or' | 'table-header' | 'page-break'
  sectionId?: string
  questionId?: string
  question?: PaperQuestionDraft
  number?: string
  isChild?: boolean
  text?: string
  /** Section marks text and alignment from the section metadata. */
  sectionMarksText?: string
  sectionMarksAlign?: 'left' | 'center' | 'right'
  attemptLabel?: string
  /** Combined-marks cell for a parent question (e.g. "[5+5]"). */
  combinedMarks?: string
  heightMm: number
}

/** Split a question body into the segments separated by `iaPageBreak`. */
function pageSegments(doc: JSONContent): { content: JSONContent[]; breakAfter: boolean }[] {
  const segments: { content: JSONContent[]; breakAfter: boolean }[] = []
  let current: JSONContent[] = []
  for (const node of doc.content ?? []) {
    if (node.type === 'iaPageBreak') {
      segments.push({ content: current, breakAfter: true })
      current = []
    } else {
      current.push(node)
    }
  }
  if (current.length > 0) {
    segments.push({ content: current, breakAfter: false })
  } else if (segments.length > 0) {
    segments[segments.length - 1].breakAfter = true
  }
  return segments.length > 0 ? segments : [{ content: doc.content ?? [], breakAfter: false }]
}

const PT_TO_MM = 25.4 / 72

/** Height of structured blocks, so page breaks stay honest in the preview. */
function estimateStructureHeightMm(doc: JSONContent): number {
  let total = 0
  const walk = (node: JSONContent) => {
    const attrs = (node.attrs ?? {}) as Record<string, unknown>
    switch (node.type) {
      case 'table':
        total += 24
        break
      case 'image':
      case 'iaImage':
        total += 22
        break
      case 'iaAnswerLines': {
        const lines = Math.max(0, Math.min(30, Number(attrs.lines) || 0))
        const spacing = Number(attrs.spacing_mm) || 8
        total += lines * spacing
        break
      }
      case 'iaAnswerBox': {
        total += Math.max(10, Math.min(200, Number(attrs.height_mm) || 40))
        break
      }
      case 'iaTraceRow': {
        total += 16
        break
      }
      case 'iaDrawFrame': {
        total += Math.max(15, Math.min(250, Number(attrs.height_mm) || 45))
        break
      }
      case 'iaStimulus': {
        total += 6
        break
      }
      case 'iaMatching': {
        const left = Array.isArray(attrs.left) ? attrs.left.length : 0
        const right = Array.isArray(attrs.right) ? attrs.right.length : 0
        total += Math.max(2, Math.max(left, right)) * 7 + 3
        break
      }
      case 'iaOrdering': {
        const items = Array.isArray(attrs.items) ? attrs.items.length : 0
        total += Math.max(2, items) * 6 + 2
        break
      }
      case 'iaPictureGrid': {
        const items = Array.isArray(attrs.items) ? attrs.items.length : 0
        const columns = Math.max(1, Math.min(6, Number(attrs.columns) || 3))
        const height = Math.max(10, Math.min(80, Number(attrs.item_height_mm) || 28))
        total += Math.ceil(Math.max(1, items) / columns) * (height + 5) + 2
        break
      }
      case 'iaLabelDiagram':
        total += 55
        break
      default:
        break
    }
    for (const child of node.content ?? []) walk(child)
  }
  walk(doc)
  return total
}

function estimateDocHeightMm(doc: JSONContent, design: TemplateDesign, widthMm: number): number {
  const fontSizeMm = design.body.font_size * PT_TO_MM
  const lineHeightMm = fontSizeMm * design.body.line_height
  const charsPerLine = Math.max(18, Math.floor(widthMm / (fontSizeMm * 0.48)))
  const text = docToText(doc)
  const paragraphs = Math.max(1, Math.ceil(text.length / charsPerLine))
  return paragraphs * lineHeightMm + estimateStructureHeightMm(doc)
}

/**
 * Approximate page breaks for the on-screen preview. The future PDF renderer
 * will paginate precisely; this estimator only keeps the preview honest about
 * the selected design and lets multi-page content be inspected.
 */
export function paginatePaper(
  sections: PaperSectionDraft[],
  design: TemplateDesign,
  paperInstructions?: string | null,
): PreviewBlock[][] {
  const numbers = numberQuestions(sections, design.body.choice_numbering)
  const dims = designPageDimensionsMm(design)
  const pageWidth = dims.width - design.page.margins.left - design.page.margins.right
  // The header prints on page 1 only, so later pages regain its height. This
  // keeps the on-screen page breaks aligned with the generated PDF.
  const pageHeight =
    dims.height -
    design.page.margins.top -
    design.page.margins.bottom -
    (design.footer.enabled ? design.footer.height : 0)
  const firstPageCapacity = Math.max(
    40,
    pageHeight - (design.header.enabled ? design.header.height : 0),
  )
  let capacity = firstPageCapacity
  const spacing = design.body.element_spacing
  const tabular = design.body.layout === 'tabular'

  const blocks: PreviewBlock[] = []
  if (paperInstructions && paperInstructions.trim()) {
    blocks.push({
      key: 'paper-instructions',
      kind: 'instructions',
      text: paperInstructions,
      heightMm: Math.max(6, Math.ceil(paperInstructions.length / 90) * 4.2 + 2),
    })
  }
  const pushQuestions = (list: PaperQuestionDraft[], isChild: boolean) => {
    const groups = new Map<string, number>()
    for (const question of list) {
      if (question.choiceGroup) {
        const seen = groups.get(question.choiceGroup) ?? 0
        groups.set(question.choiceGroup, seen + 1)
        if (seen > 0) {
          blocks.push({ key: `or-${question.clientId}`, kind: 'or', heightMm: 6 })
        }
      }
      const segments = pageSegments(question.content)
      const multipleSegments = segments.length > 1
      segments.forEach((segment, segmentIndex) => {
        const segmentQuestion =
          segment.content.length === (question.content.content ?? []).length
            ? question
            : { ...question, content: { ...question.content, content: segment.content } }
        const contentHeight = estimateDocHeightMm(segmentQuestion.content, design, pageWidth)
        const optionHeight =
          segmentIndex === 0 && kindHasOptions(question.kind)
            ? question.options.length * (design.body.font_size * PT_TO_MM * 1.5 + 1)
            : 0
        // An empty parent is only a numbering wrapper: its rows come from the
        // subquestions, so never emit a blank numbered line for it (any layout).
        const isWrapper =
          question.children.length > 0 &&
          !docHasContent(question.content) &&
          question.options.length === 0
        if (!isWrapper) {
          blocks.push({
            key: multipleSegments ? `${question.clientId}-seg${segmentIndex}` : question.clientId,
            kind: 'question',
            questionId: question.clientId,
            question: segmentQuestion,
            number: segmentIndex === 0 ? numbers.get(question.clientId) : '',
            isChild,
            combinedMarks: segmentIndex === 0 ? combinedMarksLabel(question) : '',
            heightMm: Math.max(8, contentHeight + optionHeight + spacing),
          })
        }
        if (segment.breakAfter) {
          blocks.push({
            key: `pb-${question.clientId}-${segmentIndex}`,
            kind: 'page-break',
            heightMm: 0,
          })
        }
      })
      pushQuestions(question.children, true)
    }
  }

  for (const section of allSections(sections)) {
    const marksMeta = section.metadata?.marks
    const marksText =
      marksMeta?.display === false
        ? ''
        : typeof marksMeta?.formula === 'string' && marksMeta.formula.trim()
          ? marksMeta.formula.trim()
          : typeof marksMeta?.total === 'number'
            ? String(marksMeta.total)
            : ''
    const attempt = section.metadata?.attempt
    const attemptLabel =
      attempt?.enabled
        ? attempt.label ||
          (typeof attempt.answer_count === 'number'
            ? `Answer any ${attempt.answer_count} of the following`
            : 'Answer any of the following')
        : undefined
    blocks.push({
      key: `sec-${section.clientId}`,
      kind: 'section',
      sectionId: section.clientId,
      text: section.title,
      sectionMarksText: marksText || undefined,
      sectionMarksAlign: marksMeta?.alignment ?? 'right',
      attemptLabel,
      heightMm: 9 + (marksText ? 3 : 0) + (attemptLabel ? 4 : 0),
    })
    if (section.instructions.trim()) {
      blocks.push({
        key: `ins-${section.clientId}`,
        kind: 'instructions',
        sectionId: section.clientId,
        text: section.instructions,
        heightMm: Math.max(6, Math.ceil(section.instructions.length / 90) * 4.2 + 2),
      })
    }
    if (tabular) {
      // One header row per section: the BCLL / CO(s) / Marks columns must sit
      // directly above their values in every section, not only the first.
      blocks.push({ key: `table-header-${section.clientId}`, kind: 'table-header', heightMm: 7 })
    }
    pushQuestions(section.questions, false)
  }

  const pages: PreviewBlock[][] = [[]]
  let used = 0
  for (const block of blocks) {
    if (block.kind === 'page-break') {
      // A forced break: start a new page but never print the control itself.
      if (used > 0) {
        pages.push([])
        used = 0
        capacity = Math.max(40, pageHeight)
      }
      continue
    }
    if (used > 0 && used + block.heightMm > capacity) {
      pages.push([])
      used = 0
      // Page 1 carries the header; subsequent pages do not.
      capacity = Math.max(40, pageHeight)
    }
    pages[pages.length - 1].push(block)
    used += block.heightMm
  }
  return pages
}

function designPageDimensionsMm(design: TemplateDesign): { width: number; height: number } {
  const base: Record<string, { width: number; height: number }> = {
    A4: { width: 210, height: 297 },
    A3: { width: 297, height: 420 },
    LEGAL: { width: 216, height: 356 },
  }
  const dims = base[design.page.size] ?? base.A4
  return design.page.orientation === 'landscape'
    ? { width: dims.height, height: dims.width }
    : dims
}
