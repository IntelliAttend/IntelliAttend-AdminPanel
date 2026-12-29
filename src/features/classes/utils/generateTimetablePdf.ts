import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { CellHookData } from 'jspdf-autotable'
import collegeCrestUrl from '../../../assets/college_crest.png?url'
import appLogoUrl from '../../../assets/logo_square.png?url'
import {
  BRAND_TEAL,
  BRAND_TEAL_DARK,
  BRAND_NAVY,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
  BORDER_COLOR,
  BORDER_LIGHT,
  BG_ALT_ROW,
  BG_HEADER_TINT,
  INSTITUTION_NAME,
  INSTITUTION_SUBTITLE,
  INSTITUTION_ACCREDITATION,
  DEFAULT_DEPARTMENT,
  CREST_ASPECT,
  APPLOGO_ASPECT,
} from '../../reports/utils/pdf/config'
import { fetchAssetAsBase64, formatDateShort } from '../../reports/utils/pdf/helpers'
import { drawPageBorder } from '../../reports/utils/pdf/primitives'

// ─────────────────────────────────────────────────────────────────────────────
// Official college TIMETABLE PDF — ONE landscape A4 page.
//
// The branding layer (palette, institutional identity, decorative border) comes
// from the Reports PDF engine so a downloaded timetable belongs to the same
// document family as the attendance reports. The timetable grid itself is
// described by the caller (the Timetable page) so the PDF can never drift from
// what is on screen: every period, break, lab span, subject and room comes from
// live application data.
//
// The whole document — header, timetable, subject & faculty details, the
// Class In-charge / HOD / Principal signature row and the footer — is laid out
// inside a fixed vertical budget so a normal timetable is always a single page.
// Row heights are derived from the number of subjects; nothing is hardcoded to
// a particular section.
// ─────────────────────────────────────────────────────────────────────────────

/** Decorative border inset (mm) — compact so the page edges are used well. */
const BORDER_INSET = 4.5
/** Content margin for the landscape page (1mm inside the decorative border). */
const MX = 5.5
/** Timetable header row height (mm). */
const GRID_HEAD_H = 12.5
/** Gap between the timetable and the subject table. */
const SEC_GAP = 2.5
/** Subject table header row height. */
const SEC_TABLE_HEAD_H = 8
/** Width of the SUBJECT column (FACULTY takes the remainder). */
const SUBJECT_COL_W = 176
/** Gap between the heading text and the nearest logo (mm). */
const LOGO_TEXT_GAP = 8
/** Height shared by both header logos (mm). */
const LOGO_H = 15.5
/** A4 landscape height (mm) and the footer baseline offset from the bottom edge. */
const PAGE_H_LANDSCAPE = 210
const FOOTER_BOTTOM_OFFSET = 6.4
const FOOTER_BASELINE = PAGE_H_LANDSCAPE - FOOTER_BOTTOM_OFFSET
/** Right edge of the footer text: 9 mm from the page edge, 4.5 mm inside the border. */
const FOOTER_RIGHT_INSET = 9
/** Footer baseline — its own constant so the signature band keeps its geometry. */
const FOOTER_TEXT_BASELINE = 202.6

// ─── SIGNATURE ROW (Class In-charge / HOD / Principal) ──────────────────────
// Three evenly spaced sections sit between the subject table and the footer on
// the same page. Each is a subtle rule with enough blank space above it for a
// handwritten signature, and the designation printed underneath. The row sits
// close to the subject table (small SIG_GAP) so no dead band is left above it.
const SIGNATURE_LABELS = ['Class In-charge', 'Head of Department (HOD)', 'Principal'] as const
/** Clear band kept between the designation labels and the footer (mm). */
const SIG_FOOTER_GAP = 8
/** Tightest footer gap allowed when an unusually long subject list needs the space. */
const SIG_FOOTER_GAP_MIN = 6.4
/** Baseline of the designation text. */
const SIG_LABEL_BASELINE = FOOTER_BASELINE - SIG_FOOTER_GAP
/** Distance between the signature rule and the designation baseline (mm). */
const SIG_LABEL_GAP = 3.8
/** Rule the signatures are written on (mm). */
const SIG_LINE_Y = SIG_LABEL_BASELINE - SIG_LABEL_GAP
/** Blank space above each rule, reserved for the handwritten signature (mm). */
const SIG_BLANK_H = 12
/** Preferred top of the reserved signature band (mm). */
const SIG_TOP = SIG_LINE_Y - SIG_BLANK_H
/** Lowest the band may slide, so the rules never touch the subject table. */
const SIG_TOP_MAX = FOOTER_BASELINE - SIG_FOOTER_GAP_MIN - SIG_LABEL_GAP - SIG_BLANK_H
/** Gap between the subject table and the signature band (mm) — kept tight. */
const SIG_GAP = 2.5
/** Hard bottom limit for the subject table (signature band + footer below it). */
const BOTTOM_LIMIT = SIG_TOP - SIG_GAP

/** Slate tint used for break columns (distinct from subject rows, still subtle). */
const BREAK_BG: [number, number, number] = [238, 242, 247]
/** Very light green used for laboratory / project blocks. */
const LAB_BG: [number, number, number] = [236, 252, 203]
/** Readable dark green for lab text (the on-screen lime is too light on paper). */
const LAB_TEXT: [number, number, number] = [77, 124, 15]
/** Teal used for regular subject labels (matches the on-screen timetable cells). */
const SUBJECT_TEXT: [number, number, number] = [13, 148, 136]

export interface TimetablePdfColumn {
  type: 'slot' | 'break'
  label: string
  timeRange: string
}

export interface TimetablePdfEntry {
  type: 'break' | 'single' | 'lab-start' | 'lab-skip'
  /** Index into the column array this entry occupies. */
  columnIndex: number
  /** Number of period columns this block spans (labs / projects). */
  span?: number
  /** Abbreviated subject label shown large in the cell. */
  subjectShort?: string
  /** Secondary line: the room only, e.g. "Room: 4204". */
  meta?: string
  isLab?: boolean
}

export interface TimetablePdfDay {
  day: string
  entries: TimetablePdfEntry[]
}

export interface TimetablePdfSubject {
  /** Complete subject name (no abbreviations). */
  name: string
  /** Complete faculty name. */
  faculty: string
}

export interface TimetablePdfOptions {
  /** Department / branch label as shown on screen, e.g. "CSE-AIML". */
  departmentLabel: string
  section: string
  /** Institution-defined class level, e.g. "Class 10", "Inter I", "3rd Year". */
  classLevel: string
  academicYear: string
  /** Semester number or numeral, e.g. "1" / "I". */
  semester?: string
  columns: TimetablePdfColumn[]
  days: TimetablePdfDay[]
  subjects: TimetablePdfSubject[]
  /** When true, returns a blob URL instead of triggering a download. */
  preview?: boolean
  /** Tenant logo from the institution profile; replaces the bundled default crest. */
  institutionLogoUrl?: string | null
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

/** "4" -> "IV", "I" -> "I", null -> "". */
function toRoman(value?: number | string | null): string {
  if (value === null || value === undefined) return ''
  const raw = String(value).trim()
  if (!raw) return ''
  if (/^[IVX]+$/i.test(raw)) return raw.toUpperCase()
  const digits = raw.replace(/[^0-9]/g, '')
  const n = Number(digits)
  if (!Number.isFinite(n) || n <= 0 || n >= ROMAN.length) return raw
  return ROMAN[n]
}

/** "CSE-AIML" -> "CSE (AIML)"; anything else is shown verbatim. */
function formatDepartment(label: string): string {
  const raw = (label || '').trim()
  if (!raw) return ''
  const parts = raw.split(/[-_/]+/).filter(Boolean)
  if (parts.length === 2 && parts[0].length <= 6) return `${parts[0]} (${parts[1]})`
  return raw.replace(/[-_]+/g, ' ')
}

const dayShort = (day: string): string =>
  day === 'Wednesday' ? 'WED' : day.slice(0, 3).toUpperCase()

// ─── INSTITUTIONAL HEADER (crest | centered identity | IntelliAttend) ───────
function drawInstitutionHeader(
  doc: jsPDF,
  collegeLogoBase64: string,
  appLogoBase64: string,
): number {
  const pw = doc.internal.pageSize.getWidth()
  const cx = pw / 2

  const nameSize = 12
  const subSize = 7.2
  const accSize = 7.2
  const deptSize = 8.6

  const measure = (text: string, size: number, style: 'bold' | 'normal') => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    return doc.getTextWidth(text)
  }

  // Logo positions are derived from the widest identity line, so both logos sit
  // close to the centred heading on every page instead of hugging the margins.
  const textW = Math.max(
    measure(INSTITUTION_NAME, nameSize, 'bold'),
    measure(INSTITUTION_SUBTITLE, subSize, 'normal'),
    measure(INSTITUTION_ACCREDITATION, accSize, 'normal'),
    measure(DEFAULT_DEPARTMENT, deptSize, 'bold'),
  )

  const crestW = LOGO_H * CREST_ASPECT
  const appW = LOGO_H * APPLOGO_ASPECT
  const logoTop = 7.2

  const minX = MX + 1
  const maxAppX = pw - MX - 1 - appW
  let crestX = cx - textW / 2 - LOGO_TEXT_GAP - crestW
  let appX = cx + textW / 2 + LOGO_TEXT_GAP

  // Keep the lockup inside the printable area without distorting the logos.
  if (crestX < minX) {
    const shift = minX - crestX
    crestX += shift
    appX += shift
  }
  if (appX > maxAppX) {
    const shift = appX - maxAppX
    crestX -= shift
    appX -= shift
  }

  if (collegeLogoBase64) {
    doc.addImage(collegeLogoBase64, 'PNG', crestX, logoTop, crestW, LOGO_H, 'tt-crest', 'FAST')
  }
  if (appLogoBase64) {
    doc.addImage(appLogoBase64, 'PNG', appX, logoTop, appW, LOGO_H, 'tt-logo', 'FAST')
  }

  // Centre the identity block across the full page width; the glyph bounds
  // overlap the logo band vertically so nothing looks detached.
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(nameSize)
  doc.setTextColor(...BRAND_NAVY)
  doc.text(INSTITUTION_NAME, cx, 11.4, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(subSize)
  doc.setTextColor(...TEXT_SECONDARY)
  doc.text(INSTITUTION_SUBTITLE, cx, 15.0, { align: 'center' })

  doc.setFontSize(accSize)
  doc.text(INSTITUTION_ACCREDITATION, cx, 18.0, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(deptSize)
  doc.setTextColor(...BRAND_NAVY)
  doc.text(DEFAULT_DEPARTMENT, cx, 21.8, { align: 'center' })

  doc.setDrawColor(...BRAND_TEAL)
  doc.setLineWidth(0.6)
  doc.line(MX, 24.0, pw - MX, 24.0)

  return 24.0
}

// ─── TITLE BLOCK (white page, teal accents only — no filled banner) ─────────
function drawTitleBlock(doc: jsPDF, opts: TimetablePdfOptions, topY: number): number {
  const pw = doc.internal.pageSize.getWidth()
  const left = MX
  const right = pw - MX
  const cx = pw / 2

  // Compact meta row: academic year (left) / issue date (right).
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.4)
  doc.setTextColor(...BRAND_TEAL_DARK)
  const metaY = topY + 3.6
  if (opts.academicYear) {
    doc.text(`ACADEMIC YEAR ${opts.academicYear}`, left, metaY)
  }
  doc.text(`EFFECTIVE FROM ${formatDateShort(new Date().toISOString())}`, right, metaY, {
    align: 'right',
  })

  // Document title. jsPDF applies the letter-spacing per glyph, including the
  // trailing one, so measure the tracked width and centre the run manually.
  const titleText = 'TIMETABLE'
  const tracking = 1.1
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15.5)
  doc.setTextColor(...BRAND_NAVY)
  const titleW = doc.getTextWidth(titleText) + tracking * (titleText.length - 1)
  doc.text(titleText, cx - titleW / 2, metaY + 6.6, { charSpace: tracking })

  // Selected academic details use the institution's own class-level label —
  // no hard-coded B.TECH / ordinal assumption. Works for Class 10, Inter I,
  // 1st Year B.Tech, or a coaching stage.
  const semester = toRoman(opts.semester)
  const department = formatDepartment(opts.departmentLabel)

  const semesterPart = semester ? ` \u2013 ${semester} SEMESTER` : ''
  const context = [department, opts.section].filter(Boolean).join(' \u2013 ')
  const classLevel = opts.classLevel
  const subtitle = context ? `${classLevel}${semesterPart}   |   ${context}` : `${classLevel}${semesterPart}`

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.2)
  doc.setTextColor(...TEXT_SECONDARY)
  doc.text(subtitle, cx, metaY + 11.0, { align: 'center' })

  // Short centred accent rule (subtle decoration, no banner).
  const ruleY = metaY + 13.4
  doc.setDrawColor(...BRAND_TEAL)
  doc.setLineWidth(0.8)
  doc.line(cx - 17, ruleY, cx + 17, ruleY)

  return ruleY + 2.4
}

// ─── TIMETABLE GRID ─────────────────────────────────────────────────────────
function drawTimetableGrid(
  doc: jsPDF,
  opts: TimetablePdfOptions,
  startY: number,
  rowH: number,
): number {
  const pw = doc.internal.pageSize.getWidth()
  const left = MX
  const contentW = pw - MX * 2

  const columns = opts.columns
  const slotCount = columns.filter((c) => c.type === 'slot').length
  const breakCount = columns.length - slotCount
  const dayW = 19
  const breakW = 19
  const slotW = Math.max(15, (contentW - dayW - breakCount * breakW) / Math.max(1, slotCount))

  const columnStyles: Record<number, Record<string, unknown>> = {
    0: { cellWidth: dayW, halign: 'center', fontStyle: 'bold', fontSize: 9.6, textColor: BRAND_NAVY },
  }
  columns.forEach((col, idx) => {
    columnStyles[idx + 1] =
      col.type === 'break'
        ? { cellWidth: breakW, halign: 'center', fontSize: 6.9, textColor: TEXT_SECONDARY }
        : { cellWidth: slotW, halign: 'center' }
  })

  const head = [
    [
      'DAY / HR',
      ...columns.map((col) =>
        // Break columns get the same two-line header as periods (label + time).
        // Only the merged vertical label inside the grid stays timing-free.
        col.type === 'break' ? `BREAK\n${col.timeRange}` : `${col.label}\n${col.timeRange}`,
      ),
    ],
  ]

  // Body: one row per day. Break columns are merged vertically across every day
  // (exactly like the on-screen grid) and lab/project blocks carry the same
  // horizontal span they have on screen. Only cells covered by a merge are
  // omitted from the row input — jspdf-autotable accounts for those by span
  // bookkeeping. Every other column MUST still get a cell: rows are mapped to
  // columns positionally, so a single gap would shift the rest of the row left.
  const body = opts.days.map((dayPlan, dayIdx) => {
    const byColumn = new Map<number, TimetablePdfEntry>()
    dayPlan.entries.forEach((entry) => byColumn.set(entry.columnIndex, entry))

    const row: Array<Record<string, unknown>> = [{ content: dayShort(dayPlan.day) }]
    let spanLeft = 0
    for (let ci = 0; ci < columns.length; ci++) {
      if (spanLeft > 0) {
        // Absorbed by the preceding lab/project block.
        spanLeft--
        continue
      }
      const col = columns[ci]
      if (col.type === 'break') {
        if (dayIdx === 0) row.push({ content: '', rowSpan: opts.days.length })
        continue
      }
      const entry = byColumn.get(ci)
      if (entry && entry.type !== 'lab-skip') {
        const span = Math.max(1, entry.span || 1)
        row.push({ content: '', colSpan: span })
        if (span > 1) spanLeft = span - 1
      } else {
        // Empty period (or an orphan skip entry): keep the column occupied.
        row.push({ content: '' })
      }
    }
    return row
  })

  autoTable(doc, {
    startY,
    head,
    body,
    theme: 'grid',
    tableWidth: contentW,
    margin: { left, right: pw - MX, top: 0, bottom: 8 },
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: { top: 1.8, bottom: 1.8, left: 1.2, right: 1.2 },
      textColor: TEXT_PRIMARY,
      lineColor: BORDER_LIGHT,
      lineWidth: 0.25,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: BRAND_TEAL_DARK,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.6,
      halign: 'center',
      valign: 'middle',
      minCellHeight: GRID_HEAD_H,
      cellPadding: { top: 1.8, bottom: 1.8, left: 1, right: 1 },
    },
    bodyStyles: {
      minCellHeight: rowH,
    },
    alternateRowStyles: {
      fillColor: BG_ALT_ROW,
    },
    columnStyles,
    didParseCell: (data: CellHookData) => {
      if (data.section === 'head') {
        // Break columns keep the header at period size/colour while trimming
        // side padding so "BREAK" + timing stays on two lines.
        const headCol = columns[data.column.index - 1]
        if (headCol?.type === 'break') {
          data.cell.styles.fontSize = 7.4
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = [255, 255, 255]
          data.cell.styles.cellPadding = { top: 1.8, bottom: 1.8, left: 0.3, right: 0.3 }
        }
        return
      }
      if (data.section !== 'body') return

      // Day column
      if (data.column.index === 0) {
        data.cell.styles.fillColor = BG_HEADER_TINT
        data.cell.styles.fontStyle = 'bold'
        data.cell.styles.fontSize = 9.2
        data.cell.styles.lineWidth = 0.4
        data.cell.styles.lineColor = BORDER_COLOR
        return
      }

      const col = columns[data.column.index - 1]
      if (!col) return

      if (col.type === 'break') {
        data.cell.styles.fillColor = BREAK_BG
        data.cell.styles.textColor = TEXT_SECONDARY
        return
      }

      const entry = opts.days[data.row.index]?.entries.find(
        (e) => e.columnIndex === data.column.index - 1,
      )

      // Alternating row tint, overridden by the lab / project green.
      if (entry?.isLab) {
        data.cell.styles.fillColor = LAB_BG
        data.cell.styles.lineColor = [190, 227, 140]
      } else if (data.row.index % 2 === 1) {
        data.cell.styles.fillColor = BG_ALT_ROW
      } else {
        data.cell.styles.fillColor = [255, 255, 255]
      }
    },
    didDrawCell: (data: CellHookData) => {
      if (data.section !== 'body') return
      const cell = data.cell

      // Break columns: one merged block reading bottom-to-top, like the on-screen
      // vertical "BIO BREAK / LUNCH BREAK" columns. No timing is printed.
      const col = columns[data.column.index - 1]
      if (col?.type === 'break') {
        if (data.row.index !== 0) return
        const label = col.label.toUpperCase()
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8.6)
        doc.setTextColor(...TEXT_SECONDARY)
        // jsPDF applies `align` in unrotated space, so centre the rotated run
        // manually: the text advances up the page from the anchor point.
        const textWidth = doc.getTextWidth(label)
        doc.text(label, cell.x + cell.width / 2 + 0.85, cell.y + cell.height / 2 + textWidth / 2, {
          angle: 90,
        })
        return
      }

      const entry = opts.days[data.row.index]?.entries.find(
        (e) => e.columnIndex === data.column.index - 1,
      )
      if (!entry?.subjectShort) return

      const cx = cell.x + cell.width / 2
      const cy = cell.y + cell.height / 2
      const isLab = !!entry.isLab
      const hasMeta = !!entry.meta

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(entry.span && entry.span > 1 ? 10.6 : 9.4)
      doc.setTextColor(...(isLab ? LAB_TEXT : SUBJECT_TEXT))
      doc.text(entry.subjectShort, cx, hasMeta ? cy - 1.0 : cy + 1.2, { align: 'center' })

      if (hasMeta) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(6.9)
        doc.setTextColor(...TEXT_SECONDARY)
        doc.text(entry.meta as string, cx, cy + 2.9, {
          align: 'center',
          maxWidth: cell.width - 2,
        })
      }
    },
  })

  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
}

// ─── SUBJECT & FACULTY DETAILS (two columns, full names only) ───────────────
function subjectRows(opts: TimetablePdfOptions): string[][] {
  if (opts.subjects.length === 0) return [['No subjects mapped to this section', '\u2014']]
  return opts.subjects.map((s) => [s.name || '\u2014', s.faculty || '\u2014'])
}

/** Exact height of the subject table for a given minimum row height. */
function subjectTableHeight(doc: jsPDF, opts: TimetablePdfOptions, rowH: number): number {
  const pw = doc.internal.pageSize.getWidth()
  const facultyW = pw - MX * 2 - SUBJECT_COL_W
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.4)

  const rows = subjectRows(opts)
  const heights = rows.map(([subject, faculty]) => {
    const lines = Math.max(
      (doc.splitTextToSize(subject, SUBJECT_COL_W - 6) as string[]).length,
      (doc.splitTextToSize(faculty, facultyW - 6) as string[]).length,
    )
    return Math.max(rowH, lines * 3.7 + 2.5)
  })

  return SEC_TABLE_HEAD_H + heights.reduce((sum, h) => sum + h, 0)
}

function drawSubjectSection(
  doc: jsPDF,
  opts: TimetablePdfOptions,
  startY: number,
  rowH: number,
): number {
  const pw = doc.internal.pageSize.getWidth()
  const left = MX
  const contentW = pw - MX * 2

  autoTable(doc, {
    startY,
    head: [['SUBJECT', 'FACULTY']],
    body: subjectRows(opts),
    theme: 'grid',
    tableWidth: contentW,
    margin: { left, right: pw - MX, top: 0, bottom: 8 },
    styles: {
      font: 'helvetica',
      fontSize: 8.4,
      cellPadding: { top: 1.3, bottom: 1.3, left: 3, right: 3 },
      textColor: TEXT_PRIMARY,
      lineColor: BORDER_LIGHT,
      lineWidth: 0.25,
      valign: 'middle',
      overflow: 'linebreak',
      minCellHeight: rowH,
    },
    headStyles: {
      fillColor: BRAND_TEAL,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'left',
      valign: 'middle',
      minCellHeight: SEC_TABLE_HEAD_H,
      cellPadding: { top: 1.8, bottom: 1.8, left: 3, right: 3 },
    },
    alternateRowStyles: {
      fillColor: BG_ALT_ROW,
    },
    columnStyles: {
      0: { cellWidth: SUBJECT_COL_W, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: contentW - SUBJECT_COL_W, halign: 'left', textColor: TEXT_SECONDARY },
    },
  })

  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
}

// ─── SIGNATURE ROW (three evenly spaced sections, one horizontal row) ──────
/**
 * Signs-off row placed between the subject table and the footer: a subtle rule
 * per section with blank space above it for a handwritten signature and the
 * designation printed underneath. Purely typographic — no fills, icons or
 * boxes — so it reads as part of the institutional document.
 *
 * `topY` is the top of the reserved signature band; it defaults to the
 * preferred position and is only pushed down for very long subject tables.
 */
function drawSignatureSections(doc: jsPDF, topY: number = SIG_TOP) {
  const pw = doc.internal.pageSize.getWidth()
  const contentW = pw - MX * 2
  const colW = contentW / SIGNATURE_LABELS.length
  const ruleW = Math.min(58, colW - 16)
  const lineY = topY + SIG_BLANK_H
  const labelY = lineY + SIG_LABEL_GAP

  SIGNATURE_LABELS.forEach((label, index) => {
    const cx = MX + colW * (index + 0.5)

    doc.setDrawColor(...BORDER_COLOR)
    doc.setLineWidth(0.3)
    doc.line(cx - ruleW / 2, lineY, cx + ruleW / 2, lineY)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.2)
    doc.setTextColor(...TEXT_PRIMARY)
    doc.text(label, cx, labelY, { align: 'center' })
  })
}

// ─── FOOTER (corporate lockup: light "Powered by" + bold "IntelliAttend") ────
// Right-aligned inside the safe margin, both runs sharing one baseline. The
// prefix stays smaller/lighter so the brand name carries the emphasis.
function drawTimetableFooter(doc: jsPDF) {
  const pw = doc.internal.pageSize.getWidth()
  const right = pw - FOOTER_RIGHT_INSET
  const prefix = 'Powered by'
  const brand = 'IntelliAttend'
  const gap = 1.2

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.9)
  const brandW = doc.getTextWidth(brand)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.6)
  const prefixW = doc.getTextWidth(prefix)

  const brandX = right - brandW

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.9)
  doc.setTextColor(...BRAND_NAVY)
  doc.text(brand, brandX, FOOTER_TEXT_BASELINE)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.6)
  doc.setTextColor(...TEXT_SECONDARY)
  doc.text(prefix, brandX - gap - prefixW, FOOTER_TEXT_BASELINE)
}

// ─── LAYOUT BUDGET ──────────────────────────────────────────────────────────
// The subject table is measured first; the six day rows absorb the rest of the
// page. Subject rows start as generous as possible and step down only when the
// grid would become cramped, so no space is wasted at the bottom.
function planLayout(
  doc: jsPDF,
  opts: TimetablePdfOptions,
  gridTop: number,
): { gridRowH: number; subjectRowH: number } {
  // Small safety margin: autotable's real row height is a fraction of a
  // millimetre larger than the estimate, and the signature band below must
  // never be touched.
  const budget = BOTTOM_LIMIT - gridTop - 1.5
  const fixed = GRID_HEAD_H + SEC_GAP

  let subjectRowH = 7.4
  let gridRowH = 12

  for (let candidate = 7.4; candidate >= 3.8; candidate -= 0.2) {
    const blockH = subjectTableHeight(doc, opts, candidate)
    const availableForRows = budget - fixed - blockH
    subjectRowH = candidate
    gridRowH = availableForRows / Math.max(1, opts.days.length)
    if (gridRowH >= 10.6) break
  }

  // Keep the grid readable but never taller than needed for a clean document.
  gridRowH = Math.max(7, Math.min(18, gridRowH))
  return { gridRowH, subjectRowH }
}

// ─── ENTRY POINT ────────────────────────────────────────────────────────────
export async function generateTimetablePdf(
  opts: TimetablePdfOptions,
): Promise<string | void> {
  const [collegeLogoBase64, appLogoBase64] = await Promise.all([
    fetchAssetAsBase64(opts.institutionLogoUrl || collegeCrestUrl),
    fetchAssetAsBase64(appLogoUrl),
  ])

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })

  // One page, always: nothing in this document calls addPage().
  drawPageBorder(doc, BORDER_INSET)

  const dividerY = drawInstitutionHeader(doc, collegeLogoBase64, appLogoBase64)
  const gridTop = drawTitleBlock(doc, opts, dividerY)

  const { gridRowH, subjectRowH } = planLayout(doc, opts, gridTop)

  const gridEnd = drawTimetableGrid(doc, opts, gridTop, gridRowH)
  const subjectEnd = drawSubjectSection(doc, opts, gridEnd + SEC_GAP, subjectRowH)

  // Preferred (raised) signature row, nudged down only if an unusually long
  // subject list reaches into it, so the footer band always stays clear.
  drawSignatureSections(doc, Math.min(Math.max(SIG_TOP, subjectEnd + SIG_GAP), SIG_TOP_MAX))

  drawTimetableFooter(doc)

  doc.setProperties({
    title: `Timetable \u2014 ${formatDepartment(opts.departmentLabel)} Section ${opts.section} (${opts.classLevel})`,
    subject: `Official class timetable, academic year ${opts.academicYear}`,
    author: 'IntelliAttend Campus Platform',
    creator: 'IntelliAttend PDF Engine v2.4.0',
    keywords: 'timetable, mrcet, intelliattend, academic, autonomous',
  })

  if (opts.preview) {
    return window.URL.createObjectURL(new Blob([doc.output('arraybuffer')], { type: 'application/pdf' }))
  }

  const safe = (v: string) => (v || '').replace(/[^A-Za-z0-9]+/g, '')
  doc.save(
    `IntelliAttend_Timetable_${safe(opts.departmentLabel)}_Section-${safe(opts.section)}_${safe(opts.classLevel)}.pdf`,
  )
}
