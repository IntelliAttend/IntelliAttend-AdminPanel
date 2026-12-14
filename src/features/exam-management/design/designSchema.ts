/**
 * Canonical examination-paper design document.
 *
 * This is the single structured representation stored in an exam template's
 * `design_json`. The designer edits it, the live preview renders it, and a
 * future PDF renderer must consume this same document — do not create a second
 * layout format elsewhere.
 *
 * The schema is intentionally millimetre-based for the page geometry and
 * point-based for type, so a server-side renderer can reproduce the preview
 * without knowing anything about the browser.
 *
 * Legacy Phase 4 documents are only `{ page: { size, orientation, margins },
 * header: { logo_left, institution_center, logo_right } }`. `normaliseDesign`
 * upgrades those in place and fills every missing default, so old system
 * templates open in the designer without a migration.
 */
import { PAPER_DIMENSIONS, normaliseOrientation, normalisePaperSize } from '../types'
import type { PaperOrientation, PaperSize } from '../types'

export const DESIGN_SCHEMA_ID = 'intelliattend.exam-paper-design'
export const DESIGN_SCHEMA_VERSION = 4

/** 96 CSS pixels per inch → millimetres, used by the live preview only. */
export const PX_PER_MM = 96 / 25.4
/** 96 CSS pixels per inch → points, used by the live preview only. */
export const PX_PER_PT = 96 / 72

export const FONT_OPTIONS = [
  { value: 'inter', label: 'Inter', css: '"Inter", "Roboto", system-ui, sans-serif' },
  { value: 'roboto', label: 'Roboto', css: '"Roboto", "Inter", system-ui, sans-serif' },
  { value: 'segoe', label: 'Segoe UI', css: '"Segoe UI", system-ui, sans-serif' },
  { value: 'arial', label: 'Arial', css: '"Arial", "Helvetica", sans-serif' },
  { value: 'georgia', label: 'Georgia', css: '"Georgia", "Times New Roman", serif' },
  { value: 'times', label: 'Times New Roman', css: '"Times New Roman", "Times", serif' },
  { value: 'cambria', label: 'Cambria', css: '"Cambria", "Georgia", serif' },
  { value: 'courier', label: 'Courier New', css: '"Courier New", "Courier", monospace' },
] as const

export type DesignFontKey = (typeof FONT_OPTIONS)[number]['value']

export const FONT_WEIGHT_OPTIONS = [
  { value: 300, label: 'Light' },
  { value: 400, label: 'Regular' },
  { value: 500, label: 'Medium' },
  { value: 600, label: 'Semi-bold' },
  { value: 700, label: 'Bold' },
  { value: 800, label: 'Extra-bold' },
] as const

export type TextAlignment = 'left' | 'center' | 'right' | 'justify'
export type HorizontalAlignment = 'left' | 'center' | 'right'
export type VerticalAlignment = 'top' | 'center' | 'bottom'
export type BorderLineStyle = 'solid' | 'dashed' | 'dotted' | 'double' | 'none'
export type PrintSides = 'single' | 'double'
export type LogoFit = 'contain' | 'cover'

export interface BorderSetting {
  width: number
  style: BorderLineStyle
  color: string
}

export interface SeparatorSetting extends BorderSetting {
  enabled: boolean
  spacing: number
}

/**
 * Free positioning applied on top of the semantic layout.
 *
 * Offsets are millimetres from the element's normal position. The PDF renderer
 * emits the same translate/rotate transform, so a drag in the designer is not
 * a preview-only effect.
 */
export interface ElementTransform {
  offset_x: number
  offset_y: number
  rotation: number
}

export interface TextBlock extends ElementTransform {
  enabled: boolean
  font_family: DesignFontKey
  font_size: number
  font_weight: number
  italic: boolean
  underline: boolean
  text_align: TextAlignment
  line_height: number
  letter_spacing: number
  color: string
  margin_top: number
  margin_bottom: number
}

export interface InstitutionBlock extends TextBlock {
  name: string
  details: string
  /** Point size for the details lines; 0 keeps the legacy 0.68em scale. */
  details_font_size: number
  details_font_weight: number
  /** Empty keeps the legacy softened colour. */
  details_color: string
}

export interface TextWithContent extends TextBlock {
  text: string
}

/** A free-text header slot (e.g. "Code No", a regulation badge). */
export interface HeaderTextBlock extends TextWithContent {
  boxed: boolean
}

/** Optional "Roll No" grid printed in the header. */
export interface RollNoSetting {
  enabled: boolean
  label: string
  boxes: number
  box_width: number
  box_height: number
  /** Number of grid lines. `1` is the classic single row of boxes. */
  rows: number
  /** Boxes per row; mirrors `boxes` but allows multi-row grids. */
  columns: number
  /** Print the 1..N index inside each box (a serial-number grid). */
  show_index: boolean
  /** `box` draws a full cell outline; `underline` prints only a bottom rule. */
  box_style: 'box' | 'underline'
}

export interface PageNumberBlock extends TextBlock {
  format: string
}

export interface LogoBlock extends ElementTransform {
  enabled: boolean
  artifact_id: string | null
  width: number
  height: number
  align: HorizontalAlignment
  valign: VerticalAlignment
  fit: LogoFit
  radius: number
  border: BorderSetting
}

export interface PageMargins {
  top: number
  right: number
  bottom: number
  left: number
}

export interface PageSettings {
  size: PaperSize
  orientation: PaperOrientation
  margins: PageMargins
  background: string
  border: BorderSetting & { enabled: boolean; inset: number }
  print_sides: PrintSides
}

/** A free-text row printed directly below the letterhead. */
export interface HeaderRow {
  id: string
  left: string
  center: string
  right: string
  font_size: number
  visible: boolean
}

export interface HeaderDesign extends ElementTransform {
  enabled: boolean
  height: number
  gap: number
  vertical_align: VerticalAlignment
  /** When false the branded logos are hidden (plain academic letterhead). */
  logos_enabled: boolean
  left_logo: LogoBlock
  left_text: HeaderTextBlock
  institution: InstitutionBlock
  right_text: HeaderTextBlock
  right_logo: LogoBlock
  roll_no: RollNoSetting
  /** Extra letterhead rows (class/subject/instructions), printed in order. */
  rows: HeaderRow[]
  separator: SeparatorSetting
}

export interface FooterDesign extends ElementTransform {
  enabled: boolean
  height: number
  gap: number
  left_text: TextWithContent
  center_text: TextWithContent
  right_text: TextWithContent
  page_number: PageNumberBlock
  separator: SeparatorSetting
}

export interface BodyDesign {
  font_family: DesignFontKey
  font_size: number
  font_weight: number
  text_align: TextAlignment
  line_height: number
  letter_spacing: number
  element_spacing: number
  color: string
  /** `flow` is the standard question cards; `tabular` is the exam register grid. */
  layout: 'flow' | 'tabular'
  /**
   * How internal-choice alternatives are numbered. `shared` prints one number
   * for a whole OR group (the classic model); `sequential` gives each
   * alternative its own number, as used by register-style university papers.
   */
  choice_numbering: 'shared' | 'sequential'
  /** Vertical distance between stacked questions, in millimetres. */
  question_gap_mm: number
  /** Ask the renderer not to split a question block across pages when it fits. */
  keep_blocks_together: boolean
  /** Outcome columns shown to the right of each tabular question row. */
  outcome_columns: {
    bcll: boolean
    co: boolean
    marks: boolean
  }
}

export interface DesignElement {
  id: string
  type: string
  [key: string]: unknown
}

/** Resolved text styling for a section heading or instruction line. */
export interface SectionTextStyle extends ElementTransform {
  font_family: DesignFontKey
  font_size: number
  font_weight: number
  italic: boolean
  underline: boolean
  color: string
  text_align: TextAlignment
}

export type CanvasElementType = 'text' | 'line' | 'rectangle' | 'ellipse' | 'image'

/**
 * A free-form element placed directly on the page.
 *
 * Coordinates are millimetres from the printable content box. Text elements
 * carry plain text plus a local style; shapes carry a fill/border. The same
 * document drives the preview and Chromium PDF renderer.
 */
export interface CanvasElement {
  id: string
  type: CanvasElementType
  page: 'first' | 'all'
  x: number
  y: number
  width: number
  height: number
  rotation: number
  z: number
  locked: boolean
  text: string
  font_family: DesignFontKey
  font_size: number
  font_weight: number
  italic: boolean
  underline: boolean
  text_align: TextAlignment
  line_height: number
  letter_spacing: number
  color: string
  fill: string
  fill_opacity: number
  border: BorderSetting
  radius: number
  fit: LogoFit
  artifact_id: string | null
}

/**
 * Examination metadata printed above the question sections.
 *
 * These are template-level defaults so the designer's live preview can show a
 * complete paper. When a real paper is rendered, authoritative per-paper /
 * per-examination values take precedence over these defaults.
 */
export interface ExamDetails extends ElementTransform {
  enabled: boolean
  date: string
  time: string
  subject_name: string
  subject_code: string
  course: string
  duration: string
  max_marks: string
  /** `inline` wraps the detail chips; `stacked` prints one labelled line each. */
  layout: 'inline' | 'stacked'
  /** Additional labelled details a particular institution prints. */
  extra_rows: ExamExtraRow[]
}

/** One extra examination detail line (e.g. "Semester: IV"). */
export interface ExamExtraRow {
  id: string
  label: string
  value: string
  visible: boolean
}

/** A section shown in the paper body, in reading order. */
export interface SectionDesign {
  id: string
  title: string
  instructions: string
  marks_display: boolean
  marks_per_question: number
  questions: number
  /** Printed next to the marks, e.g. "Marks" or "Max. Marks". */
  marks_label: string
  marks_alignment: HorizontalAlignment
  /** Keep the heading and its first question on the same page. */
  keep_together: boolean
  title_style: SectionTextStyle
  instructions_style: SectionTextStyle
}

/** Document-level identity and adaptation hints. Never printed on the paper. */
export interface DesignMeta {
  name: string
  description: string
  audience: '' | 'school' | 'college'
  level: string
  /** BCP-47 tag; reserves the shape for bilingual papers without a UI yet. */
  language: string
  tags: string[]
}

export type TemplateDesign = {
  schema: typeof DESIGN_SCHEMA_ID
  version: number
  meta: DesignMeta
  page: PageSettings
  header: HeaderDesign
  footer: FooterDesign
  body: BodyDesign
  exam: ExamDetails
  sections: SectionDesign[]
  elements: CanvasElement[]
}

export interface DesignDefaults {
  institutionName?: string
  institutionDetails?: string
  /**
   * Short identities the tenant may have stored in an existing design header
   * (tenant code, display name). When the stored header name matches one of
   * these, the full `institutionName` is shown instead of the acronym.
   */
  institutionAliases?: string[]
}

export const DEFAULT_INSTITUTION_NAME = 'Malla Reddy College of Engineering and Technology'
export const DEFAULT_INSTITUTION_DETAILS =
  'Maisammaguda, Dhulapally, Secunderabad - 500100\nAffiliated to JNTUH · Approved by AICTE'

export const DEFAULT_PAGE_MARGINS: PageMargins = { top: 18, right: 18, bottom: 18, left: 18 }

const BORDER_STYLES: BorderLineStyle[] = ['solid', 'dashed', 'dotted', 'double', 'none']
const TEXT_ALIGNMENTS: TextAlignment[] = ['left', 'center', 'right', 'justify']
const HORIZONTAL_ALIGNMENTS: HorizontalAlignment[] = ['left', 'center', 'right']
const VERTICAL_ALIGNMENTS: VerticalAlignment[] = ['top', 'center', 'bottom']
const PRINT_SIDES: PrintSides[] = ['single', 'double']
const LOGO_FITS: LogoFit[] = ['contain', 'cover']

// ── Small, strict readers ─────────────────────────────────────────────

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function clamp(value: number, min: number, max: number): number {
  const hi = Math.max(min, max)
  return Math.min(hi, Math.max(min, value))
}

function num(value: unknown, fallback: number, min: number, max: number): number {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number.parseFloat(value)
        : Number.NaN
  return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function hex(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback
}

function fontKey(value: unknown, fallback: DesignFontKey = 'inter'): DesignFontKey {
  return FONT_OPTIONS.some((option) => option.value === value)
    ? (value as DesignFontKey)
    : fallback
}

function fontWeight(value: unknown, fallback = 400): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value), 10)
  const allowed = FONT_WEIGHT_OPTIONS.map((option) => option.value as number)
  return allowed.includes(parsed) ? parsed : fallback
}

function parseLengthMm(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const match = value.match(/-?\d+(?:\.\d+)?/)
    if (match) {
      const parsed = Number.parseFloat(match[0])
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return fallback
}

export function fontCss(key: DesignFontKey): string {
  return FONT_OPTIONS.find((option) => option.value === key)?.css ?? FONT_OPTIONS[0].css
}

export function fontLabel(key: DesignFontKey): string {
  return FONT_OPTIONS.find((option) => option.value === key)?.label ?? 'Inter'
}

// ── Geometry ──────────────────────────────────────────────────────────

/** Page dimensions in millimetres, already swapped for landscape. */
export function pageDimensionsMm(
  size: PaperSize,
  orientation: PaperOrientation,
): { width: number; height: number } {
  const base = PAPER_DIMENSIONS[normalisePaperSize(size)]
  return orientation === 'landscape'
    ? { width: base.height, height: base.width }
    : { width: base.width, height: base.height }
}

export function designPageDimensions(design: TemplateDesign): { width: number; height: number } {
  return pageDimensionsMm(design.page.size, design.page.orientation)
}

export function pageDimensionsPx(
  design: TemplateDesign,
  zoom = 1,
): { width: number; height: number } {
  const { width, height } = designPageDimensions(design)
  return { width: width * PX_PER_MM * zoom, height: height * PX_PER_MM * zoom }
}

export function formatPageNumber(format: string, page: number, pages: number): string {
  return format.replaceAll('{page}', String(page)).replaceAll('{pages}', String(pages))
}

// ── Builders ──────────────────────────────────────────────────────────

function defaultBorder(overrides: Partial<BorderSetting> = {}): BorderSetting {
  return { width: 0.5, style: 'solid', color: '#cbd5e1', ...overrides }
}

function defaultTransform(overrides: Partial<ElementTransform> = {}): ElementTransform {
  return { offset_x: 0, offset_y: 0, rotation: 0, ...overrides }
}

export function defaultSectionTextStyle(
  body: Pick<BodyDesign, 'font_family' | 'font_size' | 'font_weight' | 'color'>,
  kind: 'title' | 'instructions' = 'title',
): SectionTextStyle {
  return {
    ...defaultTransform(),
    font_family: body.font_family,
    font_size: kind === 'title' ? body.font_size + 1 : Math.max(6, body.font_size * 0.86),
    font_weight: kind === 'title' ? 700 : body.font_weight,
    italic: kind === 'instructions',
    underline: false,
    color: kind === 'title' ? body.color : body.color,
    text_align: kind === 'title' ? 'center' : 'left',
  }
}

function defaultText(overrides: Partial<TextBlock> = {}): TextBlock {
  return {
    ...defaultTransform(),
    enabled: true,
    font_family: 'inter',
    font_size: 10,
    font_weight: 400,
    italic: false,
    underline: false,
    text_align: 'left',
    line_height: 1.35,
    letter_spacing: 0,
    color: '#0f172a',
    margin_top: 0,
    margin_bottom: 0,
    ...overrides,
  }
}

function defaultLogo(overrides: Partial<LogoBlock> = {}): LogoBlock {
  return {
    ...defaultTransform(),
    enabled: true,
    artifact_id: null,
    width: 20,
    height: 20,
    align: 'left',
    valign: 'center',
    fit: 'contain',
    radius: 0,
    border: defaultBorder({ width: 0, color: '#cbd5e1' }),
    ...overrides,
  }
}

export function createDefaultDesign(defaults: DesignDefaults = {}): TemplateDesign {
  return {
    schema: DESIGN_SCHEMA_ID,
    version: DESIGN_SCHEMA_VERSION,
    meta: {
      name: '',
      description: '',
      audience: '',
      level: '',
      language: 'en',
      tags: [],
    },
    page: {
      size: 'A4',
      orientation: 'portrait',
      margins: { ...DEFAULT_PAGE_MARGINS },
      background: '#ffffff',
      border: { ...defaultBorder(), enabled: false, inset: 4 },
      print_sides: 'single',
    },
    header: {
      ...defaultTransform(),
      enabled: true,
      height: 30,
      gap: 10,
      vertical_align: 'center',
      logos_enabled: true,
      left_logo: defaultLogo({ align: 'left' }),
      left_text: {
        ...defaultText({ font_size: 10, font_weight: 700, text_align: 'left' }),
        text: '',
        boxed: false,
        enabled: false,
      },
      institution: {
        ...defaultText({
          font_size: 15,
          font_weight: 700,
          text_align: 'center',
          line_height: 1.25,
          margin_bottom: 0,
        }),
        name: defaults.institutionName ?? DEFAULT_INSTITUTION_NAME,
        details: defaults.institutionDetails ?? DEFAULT_INSTITUTION_DETAILS,
        details_font_size: 10,
        details_font_weight: 400,
        details_color: '',
      },
      right_text: {
        ...defaultText({ font_size: 11, font_weight: 700, text_align: 'right' }),
        text: '',
        boxed: true,
        enabled: false,
      },
      right_logo: defaultLogo({ width: 22, height: 16, align: 'right' }),
      roll_no: {
        enabled: false,
        label: 'Roll No',
        boxes: 10,
        box_width: 8,
        box_height: 6,
        rows: 1,
        columns: 10,
        show_index: false,
        box_style: 'box',
      },
      rows: [],
      separator: {
        enabled: true,
        width: 0.75,
        style: 'solid',
        color: '#0f172a',
        spacing: 3,
      },
    },
    footer: {
      ...defaultTransform(),
      enabled: true,
      height: 16,
      gap: 8,
      left_text: {
        ...defaultText({ font_size: 9, color: '#475569' }),
        text: 'Examination Branch',
      },
      center_text: {
        ...defaultText({ font_size: 9, text_align: 'center', color: '#475569' }),
        text: 'Confidential - for internal use only',
      },
      right_text: {
        ...defaultText({ font_size: 9, text_align: 'right', color: '#475569' }),
        text: 'IntelliAttend',
      },
      page_number: {
        ...defaultText({ font_size: 9, text_align: 'right', color: '#475569' }),
        format: 'Page {page} of {pages}',
      },
      separator: {
        enabled: true,
        width: 0.5,
        style: 'solid',
        color: '#94a3b8',
        spacing: 2,
      },
    },
    body: {
      font_family: 'inter',
      font_size: 11,
      font_weight: 400,
      text_align: 'left',
      line_height: 1.6,
      letter_spacing: 0,
      element_spacing: 6,
      color: '#0f172a',
      layout: 'flow',
      choice_numbering: 'shared',
      question_gap_mm: 3,
      keep_blocks_together: false,
      outcome_columns: { bcll: false, co: false, marks: false },
    },
    exam: {
      ...defaultTransform(),
      enabled: true,
      date: '',
      time: '',
      subject_name: '',
      subject_code: '',
      course: '',
      duration: '',
      max_marks: '',
      layout: 'inline',
      extra_rows: [],
    },
    sections: [
      {
        id: 'section-a',
        title: 'SECTION A',
        instructions: 'Answer all questions. Each question carries 5 marks.',
        marks_display: true,
        marks_per_question: 5,
        questions: 6,
        marks_label: 'Marks',
        marks_alignment: 'right',
        keep_together: false,
        title_style: defaultSectionTextStyle(
          { font_family: 'inter', font_size: 11, font_weight: 400, color: '#0f172a' },
          'title',
        ),
        instructions_style: defaultSectionTextStyle(
          { font_family: 'inter', font_size: 11, font_weight: 400, color: '#0f172a' },
          'instructions',
        ),
      },
      {
        id: 'section-b',
        title: 'SECTION B',
        instructions: 'Answer all questions. Each question carries 5 marks.',
        marks_display: true,
        marks_per_question: 5,
        questions: 4,
        marks_label: 'Marks',
        marks_alignment: 'right',
        keep_together: false,
        title_style: defaultSectionTextStyle(
          { font_family: 'inter', font_size: 11, font_weight: 400, color: '#0f172a' },
          'title',
        ),
        instructions_style: defaultSectionTextStyle(
          { font_family: 'inter', font_size: 11, font_weight: 400, color: '#0f172a' },
          'instructions',
        ),
      },
    ],
    elements: [],
  }
}

// ── Normalisation ─────────────────────────────────────────────────────

function normaliseMargins(raw: unknown, dims: { width: number; height: number }): PageMargins {
  let margins: PageMargins
  if (typeof raw === 'string' || typeof raw === 'number') {
    const side = clamp(parseLengthMm(raw, DEFAULT_PAGE_MARGINS.top), 5, 40)
    margins = { top: side, right: side, bottom: side, left: side }
  } else {
    const record = asRecord(raw)
    margins = {
      top: num(record.top, DEFAULT_PAGE_MARGINS.top, 5, 40),
      right: num(record.right, DEFAULT_PAGE_MARGINS.right, 5, 40),
      bottom: num(record.bottom, DEFAULT_PAGE_MARGINS.bottom, 5, 40),
      left: num(record.left, DEFAULT_PAGE_MARGINS.left, 5, 40),
    }
  }
  // Always leave a usable content box, whatever a legacy document said.
  const maxHorizontal = Math.max(5, (dims.width - 60) / 2)
  const maxVertical = Math.max(5, (dims.height - 80) / 2)
  margins.left = Math.min(margins.left, maxHorizontal)
  margins.right = Math.min(margins.right, maxHorizontal)
  margins.top = Math.min(margins.top, maxVertical)
  margins.bottom = Math.min(margins.bottom, maxVertical)
  return margins
}

function normaliseBorder(raw: unknown, fallback: BorderSetting): BorderSetting {
  const record = asRecord(raw)
  return {
    width: num(record.width, fallback.width, 0, 4),
    style: oneOf(record.style, BORDER_STYLES, fallback.style),
    color: hex(record.color, fallback.color),
  }
}

function normaliseSeparator(raw: unknown, fallback: SeparatorSetting): SeparatorSetting {
  const record = asRecord(raw)
  return {
    enabled: bool(record.enabled, fallback.enabled),
    width: num(record.width, fallback.width, 0, 4),
    style: oneOf(record.style, BORDER_STYLES, fallback.style),
    color: hex(record.color, fallback.color),
    spacing: num(record.spacing, fallback.spacing, 0, 12),
  }
}

function normaliseTransform(
  record: Record<string, unknown>,
  fallback: ElementTransform,
): ElementTransform {
  return {
    offset_x: num(record.offset_x, fallback.offset_x, -400, 400),
    offset_y: num(record.offset_y, fallback.offset_y, -400, 400),
    rotation: num(record.rotation, fallback.rotation, -180, 180),
  }
}

function normaliseText(raw: unknown, fallback: TextBlock): TextBlock {
  const record = asRecord(raw)
  return {
    ...normaliseTransform(record, fallback),
    enabled: bool(record.enabled, fallback.enabled),
    font_family: fontKey(record.font_family, fallback.font_family),
    font_size: num(record.font_size, fallback.font_size, 6, 32),
    font_weight: fontWeight(record.font_weight, fallback.font_weight),
    italic: bool(record.italic, fallback.italic),
    underline: bool(record.underline, fallback.underline),
    text_align: oneOf(record.text_align, TEXT_ALIGNMENTS, fallback.text_align),
    line_height: num(record.line_height, fallback.line_height, 0.9, 3),
    letter_spacing: num(record.letter_spacing, fallback.letter_spacing, -1, 4),
    color: hex(record.color, fallback.color),
    margin_top: num(record.margin_top, fallback.margin_top, 0, 12),
    margin_bottom: num(record.margin_bottom, fallback.margin_bottom, 0, 12),
  }
}

function normaliseLogo(
  raw: unknown,
  fallback: LogoBlock,
  maxWidth: number,
  maxHeight: number,
): LogoBlock {
  const record = asRecord(raw)
  return {
    ...normaliseTransform(record, fallback),
    enabled: bool(record.enabled, fallback.enabled),
    artifact_id:
      typeof record.artifact_id === 'string' && record.artifact_id.length > 0
        ? record.artifact_id
        : null,
    width: num(record.width, fallback.width, 5, maxWidth),
    height: num(record.height, fallback.height, 5, maxHeight),
    align: oneOf(record.align, HORIZONTAL_ALIGNMENTS, fallback.align),
    valign: oneOf(record.valign, VERTICAL_ALIGNMENTS, fallback.valign),
    fit: oneOf(record.fit, LOGO_FITS, fallback.fit),
    radius: num(record.radius, fallback.radius, 0, 12),
    border: normaliseBorder(record.border, fallback.border),
  }
}

function normaliseTextContent(
  raw: unknown,
  fallback: TextWithContent,
): TextWithContent {
  // A legacy document may store a plain string in the footer slot.
  if (typeof raw === 'string') {
    return { ...fallback, text: raw, enabled: raw.trim().length > 0 }
  }
  const record = asRecord(raw)
  return {
    ...normaliseText(record, fallback),
    text: typeof record.text === 'string' ? record.text : fallback.text,
  }
}

function normalisePageNumber(raw: unknown, fallback: PageNumberBlock): PageNumberBlock {
  if (typeof raw === 'boolean') {
    return { ...fallback, enabled: raw }
  }
  if (typeof raw === 'string') {
    return { ...fallback, enabled: true, format: raw }
  }
  const record = asRecord(raw)
  return {
    ...normaliseText(record, fallback),
    format:
      typeof record.format === 'string' && record.format.trim().length > 0
        ? record.format
        : fallback.format,
  }
}

/**
 * Upgrade a legacy literal header code into its token form so existing
 * templates bind to Examination Setup without a data migration. The server's
 * PDF renderer applies the same rule.
 */
const LEGACY_LEFT_CODE = /^\s*(?:code\s*no\.?|code)\s*:?\s*\S+/i
const LEGACY_RIGHT_CODE = /^\s*[A-Z]{1,4}\d{2}[A-Z0-9]*\s*$/

export function migrateHeaderCode(text: string, slot: 'left' | 'right'): string {
  const value = (text ?? '').trim()
  if (!value) return text
  if (slot === 'left' && LEGACY_LEFT_CODE.test(value)) return 'Code No: {subject_code}'
  if (slot === 'right' && LEGACY_RIGHT_CODE.test(value)) return '{regulation}'
  return text
}

function normaliseHeaderText(
  raw: unknown,
  fallback: HeaderTextBlock,
): HeaderTextBlock {  const record = asRecord(raw)
  return {
    ...normaliseTextContent(raw, fallback),
    boxed: bool(record.boxed, fallback.boxed),
  }
}

function normaliseRollNo(raw: unknown, fallback: RollNoSetting): RollNoSetting {
  const record = asRecord(raw)
  return {
    enabled: bool(record.enabled, fallback.enabled),
    label: str(record.label, fallback.label, 40),
    boxes: Math.round(num(record.boxes, fallback.boxes, 0, 20)),
    box_width: num(record.box_width, fallback.box_width, 2, 20),
    box_height: num(record.box_height, fallback.box_height, 2, 20),
    rows: Math.round(num(record.rows, fallback.rows, 1, 10)),
    columns: Math.round(num(record.columns, fallback.columns, 0, 20)),
    show_index: bool(record.show_index, fallback.show_index),
    box_style: oneOf(record.box_style, ['box', 'underline'] as const, fallback.box_style),
  }
}

export const MAX_HEADER_ROWS = 8
export const MAX_EXAM_EXTRA_ROWS = 12

function normaliseHeaderRows(raw: unknown): HeaderRow[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return raw.slice(0, MAX_HEADER_ROWS).map((item, index) => {
    const record = asRecord(item)
    let id =
      typeof record.id === 'string' && record.id.trim()
        ? record.id.trim().slice(0, 64)
        : `header-row-${index + 1}`
    while (seen.has(id)) id = `${id}-${index + 1}`
    seen.add(id)
    return {
      id,
      left: str(record.left, '', 200),
      center: str(record.center, '', 200),
      right: str(record.right, '', 200),
      font_size: num(record.font_size, 10, 6, 24),
      visible: bool(record.visible, true),
    }
  })
}

function normaliseExamExtraRows(raw: unknown): ExamExtraRow[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return raw.slice(0, MAX_EXAM_EXTRA_ROWS).map((item, index) => {
    const record = asRecord(item)
    let id =
      typeof record.id === 'string' && record.id.trim()
        ? record.id.trim().slice(0, 64)
        : `exam-row-${index + 1}`
    while (seen.has(id)) id = `${id}-${index + 1}`
    seen.add(id)
    return {
      id,
      label: str(record.label, '', 60),
      value: str(record.value, '', 200),
      visible: bool(record.visible, true),
    }
  })
}

function normaliseMeta(raw: unknown, fallback: DesignMeta): DesignMeta {
  const record = asRecord(raw)
  const tags = Array.isArray(record.tags)
    ? record.tags
        .filter((tag): tag is string => typeof tag === 'string')
        .map((tag) => tag.trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 20)
    : fallback.tags
  return {
    name: str(record.name, fallback.name, 120),
    description: str(record.description, fallback.description, 500),
    audience: oneOf(record.audience, ['', 'school', 'college'] as const, fallback.audience),
    level: str(record.level, fallback.level, 40),
    language: str(record.language, fallback.language, 20),
    tags,
  }
}

export const MAX_SECTIONS = 12
const SECTION_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

function str(value: unknown, fallback: string, maxLength = 200): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : fallback
}

function normaliseExam(raw: unknown, fallback: ExamDetails): ExamDetails {
  const record = asRecord(raw)
  return {
    ...normaliseTransform(record, fallback),
    enabled: bool(record.enabled, fallback.enabled),
    date: str(record.date, fallback.date, 40),
    time: str(record.time, fallback.time, 40),
    subject_name: str(record.subject_name, fallback.subject_name, 160),
    subject_code: str(record.subject_code, fallback.subject_code, 40),
    course: str(record.course, fallback.course, 120),
    duration: str(record.duration, fallback.duration, 40),
    max_marks: str(record.max_marks, fallback.max_marks, 40),
    layout: oneOf(record.layout, ['inline', 'stacked'] as const, fallback.layout),
    extra_rows: normaliseExamExtraRows(record.extra_rows),
  }
}

function normaliseSectionTextStyle(
  raw: unknown,
  fallback: SectionTextStyle,
): SectionTextStyle {
  const record = asRecord(raw)
  return {
    ...normaliseTransform(record, fallback),
    font_family: fontKey(record.font_family, fallback.font_family),
    font_size: num(record.font_size, fallback.font_size, 6, 32),
    font_weight: fontWeight(record.font_weight, fallback.font_weight),
    italic: bool(record.italic, fallback.italic),
    underline: bool(record.underline, fallback.underline),
    color: hex(record.color, fallback.color),
    text_align: oneOf(record.text_align, TEXT_ALIGNMENTS, fallback.text_align),
  }
}

function normaliseSection(raw: unknown, fallback: SectionDesign, index: number): SectionDesign {
  const record = asRecord(raw)
  const title =
    typeof record.title === 'string' && record.title.trim()
      ? record.title.trim().slice(0, 80)
      : fallback.title
  const id =
    typeof record.id === 'string' && record.id.trim()
      ? record.id.trim().slice(0, 64)
      : `${fallback.id}-${index + 1}`
  return {
    id,
    title,
    instructions: str(record.instructions, fallback.instructions, 400),
    marks_display: bool(record.marks_display, fallback.marks_display),
    marks_per_question: num(record.marks_per_question, fallback.marks_per_question, 0, 100),
    questions: Math.round(num(record.questions, fallback.questions, 0, 40)),
    marks_label: str(record.marks_label, fallback.marks_label, 40),
    marks_alignment: oneOf(
      record.marks_alignment,
      HORIZONTAL_ALIGNMENTS,
      fallback.marks_alignment,
    ),
    keep_together: bool(record.keep_together, fallback.keep_together),
    title_style: normaliseSectionTextStyle(record.title_style, fallback.title_style),
    instructions_style: normaliseSectionTextStyle(
      record.instructions_style,
      fallback.instructions_style,
    ),
  }
}

function normaliseSections(raw: unknown, fallback: SectionDesign[]): SectionDesign[] {
  if (!Array.isArray(raw)) return fallback.map((section) => ({ ...section }))
  const seen = new Set<string>()
  return raw.slice(0, MAX_SECTIONS).map((item, index) => {
    const base =
      fallback[Math.min(index, fallback.length - 1)] ?? {
        id: `section-${index + 1}`,
        title: `SECTION ${SECTION_LETTERS[index] ?? index + 1}`,
        instructions: 'Answer all questions.',
        marks_display: true,
        marks_per_question: 5,
        questions: 5,
        marks_label: 'Marks',
        marks_alignment: 'right',
        keep_together: false,
        title_style: defaultSectionTextStyle(
          { font_family: 'inter', font_size: 11, font_weight: 400, color: '#0f172a' },
          'title',
        ),
        instructions_style: defaultSectionTextStyle(
          { font_family: 'inter', font_size: 11, font_weight: 400, color: '#0f172a' },
          'instructions',
        ),
      }
    const section = normaliseSection(item, base, index)
    let id = section.id || `section-${index + 1}`
    while (seen.has(id)) id = `${id}-${index + 1}`
    seen.add(id)
    return { ...section, id }
  })
}

/** Build a fresh section for the Content workspace's "Add section" action. */
export function createBlankSection(
  index: number,
  overrides: Partial<SectionDesign> = {},
): SectionDesign {
  return {
    id: `section-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title: `SECTION ${SECTION_LETTERS[index] ?? String(index + 1)}`,
    instructions: 'Answer all questions.',
    marks_display: true,
    marks_per_question: 5,
    questions: 5,
    marks_label: 'Marks',
    marks_alignment: 'right',
    keep_together: false,
    title_style: defaultSectionTextStyle(
      { font_family: 'inter', font_size: 11, font_weight: 400, color: '#0f172a' },
      'title',
    ),
    instructions_style: defaultSectionTextStyle(
      { font_family: 'inter', font_size: 11, font_weight: 400, color: '#0f172a' },
      'instructions',
    ),
    ...overrides,
  }
}

/** "2026-12-07" → "Monday, 07 December 2026" for the exam-details line. */
export function examDateLabel(value: string): string {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

/** "2026-12-07" → "07/12/26" for the printed examination header. */
export function examDateShortLabel(value: string): string {
  if (!value) return ''
  if (/^\d{2}\/\d{2}\/\d{2}$/.test(value)) return value
  const withTime = value.includes('T') ? value : `${value}T00:00:00`
  let date = new Date(withTime)
  if (Number.isNaN(date.getTime())) date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = String(date.getFullYear() % 100).padStart(2, '0')
  return `${day}/${month}/${year}`
}

const CANVAS_ELEMENT_TYPES = [
  'text',
  'line',
  'rectangle',
  'ellipse',
  'image',
] as const

function normaliseCanvasElement(raw: unknown, index: number): CanvasElement | null {
  const record = asRecord(raw)
  const type = oneOf(record.type, CANVAS_ELEMENT_TYPES, 'text')
  const id =
    typeof record.id === 'string' && record.id.trim()
      ? record.id.trim().slice(0, 64)
      : `element-${index + 1}`
  return {
    id,
    type,
    page: oneOf(record.page, ['first', 'all'] as const, 'all'),
    x: num(record.x, 0, -200, 400),
    y: num(record.y, 0, -200, 600),
    width: num(record.width, type === 'line' ? 60 : 40, 1, 400),
    height: num(record.height, type === 'line' ? 0 : 12, 0, 400),
    rotation: num(record.rotation, 0, -180, 180),
    z: Math.round(num(record.z, index, -50, 500)),
    locked: bool(record.locked, false),
    text: typeof record.text === 'string' ? record.text.slice(0, 500) : '',
    font_family: fontKey(record.font_family, 'inter'),
    font_size: num(record.font_size, 10, 6, 32),
    font_weight: fontWeight(record.font_weight, 400),
    italic: bool(record.italic, false),
    underline: bool(record.underline, false),
    text_align: oneOf(record.text_align, TEXT_ALIGNMENTS, 'left'),
    line_height: num(record.line_height, 1.35, 0.9, 3),
    letter_spacing: num(record.letter_spacing, 0, -1, 4),
    color: hex(record.color, '#0f172a'),
    fill: hex(record.fill, '#ffffff'),
    fill_opacity: num(record.fill_opacity, 0, 0, 1),
    border: normaliseBorder(record.border, defaultBorder()),
    radius: num(record.radius, 0, 0, 40),
    fit: oneOf(record.fit, LOGO_FITS, 'contain'),
    artifact_id:
      typeof record.artifact_id === 'string' && record.artifact_id.length > 0
        ? record.artifact_id
        : null,
  }
}

function normaliseCanvasElements(raw: unknown): CanvasElement[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return raw
    .slice(0, 80)
    .map((item, index) => normaliseCanvasElement(item, index))
    .filter((item): item is CanvasElement => item !== null)
    .map((item, index) => {
      let id = item.id || `element-${index + 1}`
      while (seen.has(id)) id = `${id}-${index + 1}`
      seen.add(id)
      return { ...item, id }
    })
}

/** Create a new canvas element with sensible defaults for each type. */
export function createCanvasElement(
  type: CanvasElementType,
  overrides: Partial<CanvasElement> = {},
): CanvasElement {
  const base: CanvasElement = {
    id: `element-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    page: 'all',
    x: 20,
    y: 20,
    width: type === 'line' ? 80 : 50,
    height: type === 'line' ? 0 : 14,
    rotation: 0,
    z: 10,
    locked: false,
    text: type === 'text' ? 'New text' : '',
    font_family: 'inter',
    font_size: 10,
    font_weight: 400,
    italic: false,
    underline: false,
    text_align: 'left',
    line_height: 1.35,
    letter_spacing: 0,
    color: '#0f172a',
    fill: '#ffffff',
    fill_opacity: type === 'text' || type === 'line' ? 0 : 0.08,
    border: defaultBorder({
      width: type === 'text' ? 0 : 0.5,
      color: type === 'line' ? '#0f172a' : '#94a3b8',
    }),
    radius: 0,
    fit: 'contain',
    artifact_id: null,
    ...overrides,
  }
  return base
}

/**
 * Upgrade and validate any stored document into the canonical shape.
 *
 * This is the only function that should read `design_json`. It never throws:
 * malformed or legacy values fall back to safe defaults and every dimension is
 * clamped so nothing can render outside the page.
 */
export function normaliseDesign(raw: unknown, defaults: DesignDefaults = {}): TemplateDesign {
  const base = createDefaultDesign(defaults)
  const document = asRecord(raw)
  const pageRaw = asRecord(document.page)
  const size = normalisePaperSize(pageRaw.size)
  const orientation = normaliseOrientation(pageRaw.orientation)
  const dims = pageDimensionsMm(size, orientation)
  const margins = normaliseMargins(pageRaw.margins, dims)

  const maxHeader = Math.min(80, dims.height * 0.3)
  const maxFooter = Math.min(60, dims.height * 0.18)
  const headerRaw = asRecord(document.header)
  const footerRaw = asRecord(document.footer)
  let headerHeight = num(headerRaw.height, base.header.height, 12, maxHeader)
  let footerHeight = num(footerRaw.height, base.footer.height, 8, maxFooter)
  const available = dims.height - margins.top - margins.bottom - 30
  if (headerHeight + footerHeight > available && headerHeight + footerHeight > 0) {
    const scale = available / (headerHeight + footerHeight)
    headerHeight = Math.max(12, headerHeight * scale)
    footerHeight = Math.max(8, footerHeight * scale)
  }

  const contentWidth = dims.width - margins.left - margins.right
  const maxLogoWidth = Math.max(8, Math.min(60, contentWidth * 0.32))
  const maxLogoHeight = Math.max(6, headerHeight - 4)

  const legacyLogoLeft = bool(headerRaw.logo_left, true)
  const legacyInstitution = bool(headerRaw.institution_center, true)
  const legacyLogoRight = bool(headerRaw.logo_right, true)

  const leftLogo = normaliseLogo(
    headerRaw.left_logo,
    { ...base.header.left_logo, enabled: legacyLogoLeft },
    maxLogoWidth,
    maxLogoHeight,
  )
  const rightLogo = normaliseLogo(
    headerRaw.right_logo,
    { ...base.header.right_logo, enabled: legacyLogoRight },
    maxLogoWidth,
    maxLogoHeight,
  )

  const institutionRaw = asRecord(headerRaw.institution)
  const storedInstitutionName =
    typeof institutionRaw.name === 'string' ? institutionRaw.name.trim() : ''
  const aliasKey = storedInstitutionName.toUpperCase()
  const storedNameIsAlias =
    storedInstitutionName.length > 0 &&
    (defaults.institutionAliases ?? []).some((alias) => alias.trim().toUpperCase() === aliasKey)
  const institution = {
    ...normaliseText(institutionRaw, {
      ...base.header.institution,
      enabled: legacyInstitution,
    }),
    name:
      storedInstitutionName.length > 0 && !storedNameIsAlias
        ? storedInstitutionName
        : base.header.institution.name,
    details:
      typeof institutionRaw.details === 'string'
        ? institutionRaw.details
        : base.header.institution.details,
    details_font_size: num(
      institutionRaw.details_font_size,
      base.header.institution.details_font_size,
      0,
      40,
    ),
    details_font_weight: fontWeight(
      institutionRaw.details_font_weight,
      base.header.institution.details_font_weight,
    ),
    details_color: hex(institutionRaw.details_color, ''),
  }

  const headerSeparatorRaw = headerRaw.separator
  const headerSeparator = normaliseSeparator(
    typeof headerSeparatorRaw === 'boolean' ? { enabled: headerSeparatorRaw } : headerSeparatorRaw,
    base.header.separator,
  )
  const leftHeaderText = normaliseHeaderText(headerRaw.left_text, base.header.left_text)
  const rightHeaderText = normaliseHeaderText(headerRaw.right_text, base.header.right_text)
  leftHeaderText.text = migrateHeaderCode(leftHeaderText.text, 'left')
  rightHeaderText.text = migrateHeaderCode(rightHeaderText.text, 'right')
  const rollNo = normaliseRollNo(headerRaw.roll_no, base.header.roll_no)
  const headerRows = normaliseHeaderRows(headerRaw.rows)

  const bodyRaw = asRecord(document.body)
  const outcomeRaw = asRecord(bodyRaw.outcome_columns)
  const body = {
    font_family: fontKey(bodyRaw.font_family, base.body.font_family),
    font_size: num(bodyRaw.font_size, base.body.font_size, 6, 24),
    font_weight: fontWeight(bodyRaw.font_weight, base.body.font_weight),
    text_align: oneOf(bodyRaw.text_align, TEXT_ALIGNMENTS, base.body.text_align),
    line_height: num(bodyRaw.line_height, base.body.line_height, 0.9, 3),
    letter_spacing: num(bodyRaw.letter_spacing, base.body.letter_spacing, -1, 4),
    element_spacing: num(bodyRaw.element_spacing, base.body.element_spacing, 0, 20),
    color: hex(bodyRaw.color, base.body.color),
    layout: oneOf(bodyRaw.layout, ['flow', 'tabular'] as const, base.body.layout),
    choice_numbering: oneOf(
      bodyRaw.choice_numbering,
      ['shared', 'sequential'] as const,
      base.body.choice_numbering,
    ),
    question_gap_mm: num(bodyRaw.question_gap_mm, base.body.question_gap_mm, 0, 40),
    keep_blocks_together: bool(bodyRaw.keep_blocks_together, base.body.keep_blocks_together),
    outcome_columns: {
      bcll: bool(outcomeRaw.bcll, base.body.outcome_columns.bcll),
      co: bool(outcomeRaw.co, base.body.outcome_columns.co),
      marks: bool(outcomeRaw.marks, base.body.outcome_columns.marks),
    },
  }

  const elements = normaliseCanvasElements(document.elements)

  return {
    schema: DESIGN_SCHEMA_ID,
    version: DESIGN_SCHEMA_VERSION,
    meta: normaliseMeta(document.meta, base.meta),
    page: {
      size,
      orientation,
      margins,
      background: hex(pageRaw.background, base.page.background),
      border: {
        ...normaliseBorder(pageRaw.border, base.page.border),
        enabled: bool(asRecord(pageRaw.border).enabled, base.page.border.enabled),
        inset: num(asRecord(pageRaw.border).inset, base.page.border.inset, 0, 20),
      },
      print_sides: oneOf(pageRaw.print_sides, PRINT_SIDES, base.page.print_sides),
    },
    header: {
      ...normaliseTransform(headerRaw, base.header),
      enabled: bool(headerRaw.enabled, base.header.enabled),
      height: headerHeight,
      gap: num(headerRaw.gap, base.header.gap, 0, 30),
      vertical_align: oneOf(
        headerRaw.vertical_align,
        VERTICAL_ALIGNMENTS,
        base.header.vertical_align,
      ),
      logos_enabled: bool(headerRaw.logos_enabled, base.header.logos_enabled),
      left_logo: leftLogo,
      left_text: leftHeaderText,
      institution,
      right_text: rightHeaderText,
      right_logo: rightLogo,
      roll_no: rollNo,
      rows: headerRows,
      separator: headerSeparator,
    },
    footer: {
      ...normaliseTransform(footerRaw, base.footer),
      enabled: bool(footerRaw.enabled, base.footer.enabled),
      height: footerHeight,
      gap: num(footerRaw.gap, base.footer.gap, 0, 20),
      left_text: normaliseTextContent(footerRaw.left_text, base.footer.left_text),
      center_text: normaliseTextContent(footerRaw.center_text, base.footer.center_text),
      right_text: normaliseTextContent(footerRaw.right_text, base.footer.right_text),
      page_number: normalisePageNumber(footerRaw.page_number, base.footer.page_number),
      separator: normaliseSeparator(footerRaw.separator, base.footer.separator),
    },
    body,
    exam: normaliseExam(document.exam, base.exam),
    sections: normaliseSections(document.sections, base.sections),
    elements,
  }
}

/** Re-run normalisation so out-of-range edits cannot leave the page. */
export function clampDesign(design: TemplateDesign): TemplateDesign {
  return normaliseDesign(design)
}

export function cloneDesign(design: TemplateDesign): TemplateDesign {
  return JSON.parse(JSON.stringify(design)) as TemplateDesign
}

// ── Dirty tracking ────────────────────────────────────────────────────

function sortForFingerprint(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortForFingerprint)
  if (value !== null && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortForFingerprint((value as Record<string, unknown>)[key])
        return acc
      }, {})
  }
  return value
}

/** Stable across key order, so a refetch does not look like an edit. */
export function designFingerprint(design: TemplateDesign): string {
  return JSON.stringify(sortForFingerprint(design))
}
