import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import logoUrl from '../../../assets/logo_square.png?url'

interface SectionSummary {
  section_id: string
  section_name: string
  total_students: number
  present: number
  absent: number
  percentage: number
  sessions_count: number
}

interface DailySummaryData {
  date: string
  student_filter: string
  total_students: number
  total_present: number
  total_absent: number
  overall_percentage: number
  sections: SectionSummary[]
}

// ─── INSTITUTIONAL CONSTANTS ─────────────────────────────────────────────────
const INSTITUTION_NAME = 'MALLA REDDY COLLEGE OF ENGINEERING AND TECHNOLOGY'
const INSTITUTION_SUBTITLE = '(An UGC Autonomous Institution)'
const DEPARTMENT = 'DEPARTMENT OF ARTIFICIAL INTELLIGENCE AND MACHINE LEARNING'
const REPORT_TITLE = 'DAILY ATTENDANCE / ABSENTEES REPORT'

const BRAND_TEAL: [number, number, number] = [13, 148, 136]
const TEXT_PRIMARY: [number, number, number] = [15, 23, 42]
const TEXT_SECONDARY: [number, number, number] = [100, 116, 139]
const BORDER_COLOR: [number, number, number] = [203, 213, 225]
const BG_LIGHT: [number, number, number] = [248, 250, 252]
const RED: [number, number, number] = [239, 68, 68]
const AMBER: [number, number, number] = [245, 158, 11]

const MARGIN = { top: 32, bottom: 32, left: 40, right: 40 }
const PAGE_W = 210 // A4 width mm
const PAGE_H = 297 // A4 height mm
const CONTENT_W = PAGE_W - MARGIN.left - MARGIN.right

// ─── REPORT ID ───────────────────────────────────────────────────────────────
function generateReportId(dateStr: string, filter: string): string {
  const d = dateStr.replace(/-/g, '').slice(0, 8)
  const filterCode = filter === 'active' ? 'A' : filter === 'detained' ? 'D' : 'ALL'
  const hash = Math.random().toString(36).substring(2, 8).toUpperCase()
  return `ATT-AIML-${d}-${filterCode}-${hash}`
}

// ─── DATE FORMATTING ─────────────────────────────────────────────────────────
const formatDateShort = (dateStr: string): string => {
  const d = new Date(dateStr + 'T00:00:00')
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}-${month}-${year}`
}

const formatDateLong = (dateStr: string): string => {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
}

const formatTimestamp = (): string => {
  return new Date().toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  })
}

// ─── SECTION NAME ────────────────────────────────────────────────────────────
const getShortSectionName = (name: string): string => {
  const stripped = name.replace(/_\d{4}$/, '')
  const m = stripped.match(/([A-Z][A-Z0-9-]+)\s+(\d+)([A-E])$/i)
  if (m) return `${m[1]} ${m[2]}-${m[3].toUpperCase()}`
  const m2 = stripped.match(/([A-Z][A-Z0-9_-]+)[_-]([A-E])$/i)
  if (m2) return `${m2[1]} ${m2[2].toUpperCase()}`
  return name
}

const isNotRecorded = (sec: SectionSummary): boolean =>
  sec.sessions_count === 0 && sec.present === 0 && sec.absent === 0

const getPctColor = (pct: number): [number, number, number] => {
  if (pct >= 75) return [16, 185, 129]   // green
  if (pct >= 50) return AMBER
  return RED
}

const filterLabel = (f: string): string =>
  f === 'active' ? 'Active Students' : f === 'detained' ? 'Detained Cohort' : 'All Enrolled Students'

// ─── LOGO FETCHING ───────────────────────────────────────────────────────────
async function fetchLogoBase64(): Promise<string> {
  const res = await fetch(logoUrl)
  const blob = await res.blob()
  return new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result as string)
    reader.readAsDataURL(blob)
  })
}

// ─── PDF DRAWING PRIMITIVES ──────────────────────────────────────────────────
function drawWatermark(doc: jsPDF, logoBase64: string) {
  const pw = doc.internal.pageSize.getWidth()
  const ph = doc.internal.pageSize.getHeight()
  doc.saveGraphicsState()
  const gstate = new (doc as any).GState({ opacity: 0.025 })
  doc.setGState(gstate)
  // Large watermark — 45% of page width, centered
  const wmSize = pw * 0.45
  doc.addImage(logoBase64, 'PNG', pw / 2 - wmSize / 2, ph / 2 - wmSize / 2, wmSize, wmSize)
  doc.restoreGraphicsState()
}

function drawFooter(doc: jsPDF, reportId: string, pageNum: number, totalPages: number) {
  const pw = doc.internal.pageSize.getWidth()
  const ph = doc.internal.pageSize.getHeight()
  const y = ph - MARGIN.bottom + 8

  // Separator
  doc.setDrawColor(...BORDER_COLOR)
  doc.setLineWidth(0.3)
  doc.line(MARGIN.left, y - 4, pw - MARGIN.right, y - 4)

  // Left: Generated info
  doc.setFontSize(6.5)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...TEXT_SECONDARY)
  doc.text(`Generated: ${formatTimestamp()}`, MARGIN.left, y)
  doc.text(`Report ID: ${reportId}`, MARGIN.left, y + 3.5)

  // Right: Page number + confidentiality
  doc.text(`Page ${pageNum} of ${totalPages}`, pw - MARGIN.right, y, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.text('CONFIDENTIAL \u2022 INSTITUTIONAL USE ONLY', pw - MARGIN.right, y + 3.5, { align: 'right' })
}

function drawPageHeader(
  doc: jsPDF,
  logoBase64: string,
  dateLabel: string,
  filterLbl: string,
  isFull: boolean,
) {
  const pw = doc.internal.pageSize.getWidth()
  let y = MARGIN.top

  if (isFull) {
    // Full header — page 1
    // College logo left
    doc.addImage(logoBase64, 'PNG', MARGIN.left, y - 2, 18, 14)
    // IntelliAttend branding right
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...BRAND_TEAL)
    doc.text('IntelliAttend', pw - MARGIN.right, y + 4, { align: 'right' })
    doc.setFontSize(6)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...TEXT_SECONDARY)
    doc.text('Smart Attendance Platform', pw - MARGIN.right, y + 7.5, { align: 'right' })
    y += 18

    // Institution
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...TEXT_PRIMARY)
    doc.text(INSTITUTION_NAME, pw / 2, y, { align: 'center' })
    y += 4.5
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...TEXT_SECONDARY)
    doc.text(INSTITUTION_SUBTITLE, pw / 2, y, { align: 'center' })
    y += 7

    // Department
    doc.setFontSize(9)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...TEXT_PRIMARY)
    doc.text(DEPARTMENT, pw / 2, y, { align: 'center' })
    y += 7

    // Report title
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...BRAND_TEAL)
    doc.text(REPORT_TITLE, pw / 2, y, { align: 'center' })
    y += 6

    // Date + scope
    doc.setFontSize(8.5)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...TEXT_SECONDARY)
    doc.text(`${dateLabel}  \u00B7  ${filterLbl}`, pw / 2, y, { align: 'center' })
    y += 5

    // Separator
    doc.setDrawColor(...BRAND_TEAL)
    doc.setLineWidth(0.6)
    doc.line(MARGIN.left, y, pw - MARGIN.right, y)
    y += 6
  } else {
    // Compact header — page 2+
    doc.setFontSize(7)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...TEXT_PRIMARY)
    doc.text(`${INSTITUTION_NAME}  \u2014  ${DEPARTMENT}`, MARGIN.left, y)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...TEXT_SECONDARY)
    doc.text(`${REPORT_TITLE}  \u00B7  ${dateLabel}`, pw - MARGIN.right, y, { align: 'right' })
    y += 4
    doc.setDrawColor(...BRAND_TEAL)
    doc.setLineWidth(0.4)
    doc.line(MARGIN.left, y, pw - MARGIN.right, y)
    y += 5
  }

  return y
}

// ─── HEIGHT CALCULATION ENGINE ───────────────────────────────────────────────
// Estimate heights without rendering, to decide pagination

function estimateTableHeight(numSections: number): number {
  // autoTable header ~8mm, each row ~5.5mm
  return 8 + numSections * 5.5 + 4 // +4 for padding
}

function estimateDayTotalHeight(): number {
  return 8 // text line
}

function estimateSummaryHeight(): number {
  // Title + horizontal table (~12mm) + padding
  return 5 + 12 + 6
}

function estimateAttentionHeight(redCount: number, notRecCount: number): number {
  if (redCount === 0 && notRecCount === 0) return 0
  let h = 5 // title
  if (redCount > 0) h += 4 + redCount * 4.5
  if (notRecCount > 0) h += 4 + notRecCount * 4.5
  return h + 6
}

function estimateSignaturesHeight(): number {
  return 20 // lines + labels
}

// ─── SECTION TABLE ───────────────────────────────────────────────────────────
function drawSectionTable(
  doc: jsPDF,
  sections: SectionSummary[],
  startY: number,
): number {
  const headers = [['S.No', 'Section', 'Total', 'Present', 'Absent', 'Attendance']]

  const body = sections.map((sec, idx) => {
    const shortName = getShortSectionName(sec.section_name)
    const nr = isNotRecorded(sec)
    return [
      String(idx + 1),
      shortName,
      String(sec.total_students),
      nr ? '\u2014' : String(sec.present),
      nr ? '\u2014' : String(sec.absent),
      nr ? 'Not Recorded' : `${sec.percentage.toFixed(1)}%`,
    ]
  })

  autoTable(doc, {
    startY,
    head: headers,
    body,
    margin: { left: MARGIN.left, right: MARGIN.right },
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.8,
      halign: 'center',
      valign: 'middle',
      lineWidth: 0.2,
      lineColor: BORDER_COLOR,
      textColor: TEXT_PRIMARY,
    },
    headStyles: {
      fillColor: BRAND_TEAL,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
      cellPadding: 3.2,
    },
    bodyStyles: { halign: 'center' },
    alternateRowStyles: { fillColor: BG_LIGHT },
    columnStyles: {
      0: { halign: 'center', cellWidth: 14 },
      1: { halign: 'left', fontStyle: 'bold', cellWidth: 30 },
      2: { halign: 'center', cellWidth: 22 },
      3: { halign: 'center', cellWidth: 22 },
      4: { halign: 'center', cellWidth: 20 },
      5: { halign: 'center', cellWidth: 36 },
    },
    didDrawPage: (data: any) => {
      // Watermark on every page
      drawWatermark(doc, (doc as any).__logoBase64 || '')
      // Repeated header on page 2+
      if (data.pageNumber > 1) {
        drawPageHeader(doc, (doc as any).__logoBase64 || '', (doc as any).__dateLabel || '', (doc as any).__filterLabel || '', false)
      }
    },
  })

  return (doc as any).lastAutoTable?.finalY || startY + 10
}

// ─── HORIZONTAL DEPARTMENT SUMMARY ───────────────────────────────────────────
function drawSummaryBlock(
  doc: jsPDF,
  data: DailySummaryData,
  y: number,
): number {
  // Title
  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...TEXT_PRIMARY)
  doc.text('DEPARTMENT ATTENDANCE SUMMARY', MARGIN.left, y)
  y += 5

  // Horizontal summary table
  const colW = CONTENT_W / 4
  const headers = ['TOTAL STUDENTS', 'PRESENT', 'ABSENT', 'ATTENDANCE']
  const values = [
    data.total_students.toLocaleString('en-IN'),
    data.total_present.toLocaleString('en-IN'),
    data.total_absent.toLocaleString('en-IN'),
    `${data.overall_percentage.toFixed(1)}%`,
  ]

  autoTable(doc, {
    startY: y,
    head: [headers],
    body: [values],
    margin: { left: MARGIN.left, right: MARGIN.right },
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 3.5,
      halign: 'center',
      valign: 'middle',
      lineWidth: 0.3,
      lineColor: BORDER_COLOR,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: TEXT_SECONDARY,
      fontStyle: 'bold',
      fontSize: 6.5,
      cellPadding: 2.5,
    },
    bodyStyles: {
      fontStyle: 'bold',
      fontSize: 10,
      textColor: TEXT_PRIMARY,
    },
    columnStyles: {
      0: { cellWidth: colW },
      1: { cellWidth: colW },
      2: { cellWidth: colW },
      3: { cellWidth: colW, textColor: getPctColor(data.overall_percentage) },
    },
    didDrawPage: () => {
      drawWatermark(doc, (doc as any).__logoBase64 || '')
    },
  })

  return ((doc as any).lastAutoTable?.finalY || y + 14) + 4
}

// ─── ATTENTION SECTION ───────────────────────────────────────────────────────
function drawAttentionSection(
  doc: jsPDF,
  sections: SectionSummary[],
  y: number,
): number {
  const redSections = sections.filter((s) => !isNotRecorded(s) && s.percentage < 75)
  const notRecSections = sections.filter((s) => isNotRecorded(s))

  if (redSections.length === 0 && notRecSections.length === 0) {
    // No attention needed
    doc.setFontSize(8)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...TEXT_PRIMARY)
    doc.text('ATTENDANCE REQUIRING ATTENTION', MARGIN.left, y)
    y += 5
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...TEXT_SECONDARY)
    doc.setFontSize(8)
    doc.text('None \u2014 All sections meet the 75% threshold.', MARGIN.left, y)
    return y + 8
  }

  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...RED)
  doc.text('ATTENDANCE REQUIRING ATTENTION', MARGIN.left, y)
  y += 5

  if (redSections.length > 0) {
    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...RED)
    doc.text(`Sections below 75% (${redSections.length})`, MARGIN.left, y)
    y += 4
    for (const sec of redSections) {
      const short = getShortSectionName(sec.section_name)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...TEXT_PRIMARY)
      doc.setFontSize(7.5)
      doc.text(`\u2022  ${short}`, MARGIN.left + 2, y)
      doc.setTextColor(...RED)
      doc.text(`${sec.percentage.toFixed(1)}%`, MARGIN.left + 45, y)
      doc.setTextColor(...TEXT_SECONDARY)
      doc.text(`(${sec.present}/${sec.total_students})`, MARGIN.left + 65, y)
      y += 4.5
    }
    y += 1
  }

  if (notRecSections.length > 0) {
    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...AMBER)
    doc.text(`Attendance Not Recorded (${notRecSections.length})`, MARGIN.left, y)
    y += 4
    for (const sec of notRecSections) {
      const short = getShortSectionName(sec.section_name)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...TEXT_PRIMARY)
      doc.setFontSize(7.5)
      doc.text(`\u2022  ${short}`, MARGIN.left + 2, y)
      y += 4.5
    }
  }

  return y + 4
}

// ─── SIGNATURES ──────────────────────────────────────────────────────────────
function drawSignatures(doc: jsPDF, y: number): number {
  const pw = doc.internal.pageSize.getWidth()
  const third = CONTENT_W / 3

  // Separator
  doc.setDrawColor(...BORDER_COLOR)
  doc.setLineWidth(0.3)
  doc.line(MARGIN.left, y, pw - MARGIN.right, y)
  y += 8

  doc.setFontSize(7.5)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...TEXT_PRIMARY)

  // Class Advisor
  doc.text('Class Advisor', MARGIN.left + third * 0.5, y, { align: 'center' })
  doc.setDrawColor(...TEXT_SECONDARY)
  doc.setLineWidth(0.3)
  doc.line(MARGIN.left + 5, y + 12, MARGIN.left + third - 10, y + 12)

  // HOD
  doc.text('HOD', MARGIN.left + third * 1.5, y, { align: 'center' })
  doc.line(MARGIN.left + third + 5, y + 12, MARGIN.left + third * 2 - 10, y + 12)

  // Principal
  doc.text('Principal', MARGIN.left + third * 2.5, y, { align: 'center' })
  doc.line(MARGIN.left + third * 2 + 5, y + 12, pw - MARGIN.right - 5, y + 12)

  return y + 18
}

// ─── MAIN PDF GENERATOR ──────────────────────────────────────────────────────
export async function generateAttendancePdf(summaries: DailySummaryData[]) {
  if (summaries.length === 0) return

  const logoBase64 = await fetchLogoBase64()
  const doc = new jsPDF('p', 'mm', 'a4')

  // Store context for didDrawPage callbacks
  ;(doc as any).__logoBase64 = logoBase64

  const reportId = generateReportId(summaries[0].date, summaries[0].student_filter)

  // Determine date label
  let dateLabel: string
  if (summaries.length === 1) {
    dateLabel = formatDateLong(summaries[0].date)
  } else {
    dateLabel = `${formatDateShort(summaries[0].date)} \u2014 ${formatDateShort(summaries[summaries.length - 1].date)} (${summaries.length} days)`
  }
  const filterLbl = filterLabel(summaries[0].student_filter)

  ;(doc as any).__dateLabel = dateLabel
  ;(doc as any).__filterLabel = filterLbl

  // Metadata
  doc.setProperties({
    title: `IntelliAttend \u2014 ${REPORT_TITLE} \u2014 ${dateLabel}`,
    subject: `${REPORT_TITLE} for ${DEPARTMENT}`,
    author: 'IntelliAttend',
    creator: 'IntelliAttend Institutional Reporting Engine',
    keywords: `attendance, report, daily, absentee, AIML, institutional report, IntelliAttend, ${reportId}`,
  })

  // ─── PHASE 1: Calculate all content heights ──────────────────────────────
  // For each date, calculate table + day total + summary + attention + signatures
  // Then decide pagination

  // Use first date's sections for height estimation (all dates share same sections)
  const allSections = summaries[0].sections
  const redCount = allSections.filter((s) => !isNotRecorded(s) && s.percentage < 75).length
  const notRecCount = allSections.filter((s) => isNotRecorded(s)).length

  // Calculate total content height for page 1
  const tableH = estimateTableHeight(allSections.length)
  const dayTotalH = summaries.length === 1 ? 0 : estimateDayTotalHeight()
  const summaryH = estimateSummaryHeight()
  const attentionH = estimateAttentionHeight(redCount, notRecCount)
  const signaturesH = estimateSignaturesHeight()

  const fullHeaderH = 52 // full header height

  // Try fitting everything on page 1
  const page1Available = PAGE_H - MARGIN.top - MARGIN.bottom - 14 // 14 for footer
  const contentForPage1 = fullHeaderH + tableH + dayTotalH + summaryH + attentionH + signaturesH

  const forceOnePage = contentForPage1 <= page1Available

  // ─── PHASE 2: Render ─────────────────────────────────────────────────────
  let pageNum = 1
  drawWatermark(doc, logoBase64)
  let y = drawPageHeader(doc, logoBase64, dateLabel, filterLbl, true)

  // Draw section table for each date
  for (let i = 0; i < summaries.length; i++) {
    const dayData = summaries[i]

    // Date sub-header (for multi-date)
    if (summaries.length > 1) {
      const pw = doc.internal.pageSize.getWidth()
      if (y > PAGE_H - MARGIN.bottom - 40) {
        doc.addPage()
        pageNum++
        drawWatermark(doc, logoBase64)
        y = drawPageHeader(doc, logoBase64, dateLabel, filterLbl, false)
      }
      doc.setDrawColor(...BRAND_TEAL)
      doc.setLineWidth(0.3)
      doc.line(MARGIN.left, y, pw - MARGIN.right, y)
      y += 5
      doc.setFontSize(9)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...BRAND_TEAL)
      doc.text(formatDateLong(dayData.date), MARGIN.left, y)
      doc.setTextColor(...TEXT_PRIMARY)
      y += 6
    }

    // Draw table
    y = drawSectionTable(doc, dayData.sections, y)

    // Day total (multi-date only)
    if (summaries.length > 1) {
      y += 2
      const dayPresent = dayData.sections.reduce((s, x) => s + x.present, 0)
      const dayTotal = dayData.sections.reduce((s, x) => s + x.total_students, 0)
      const dayPct = dayTotal > 0 ? ((dayPresent / dayTotal) * 100).toFixed(1) : '0.0'
      doc.setFontSize(8)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...BRAND_TEAL)
      doc.text(`Day Total: ${dayPresent.toLocaleString('en-IN')} / ${dayTotal.toLocaleString('en-IN')} (${dayPct}%)`, MARGIN.left, y)
      doc.setTextColor(...TEXT_PRIMARY)
      y += 7
    }
  }

  // ─── Keep-together block: Summary + Attention + Signatures ───────────────
  const keepTogetherH = summaryH + attentionH + signaturesH
  const remainingSpace = PAGE_H - y - MARGIN.bottom - 14 // 14 for footer

  if (keepTogetherH > remainingSpace && !forceOnePage) {
    // Move entire block to next page
    doc.addPage()
    pageNum++
    drawWatermark(doc, logoBase64)
    y = drawPageHeader(doc, logoBase64, dateLabel, filterLbl, false)
  }

  // Grand total (if multiple dates)
  if (summaries.length > 1) {
    const grandPresent = summaries.reduce((s, d) => s + d.total_present, 0)
    const grandTotalStudents = summaries[0].total_students
    const grandAbsent = summaries.reduce((s, d) => s + d.total_absent, 0)
    const grandPct = grandTotalStudents > 0
      ? ((grandPresent / grandTotalStudents / summaries.length) * 100).toFixed(1)
      : '0.0'

    // Build a single-day summary object for the horizontal block
    const mergedSummary: DailySummaryData = {
      date: summaries[0].date,
      student_filter: summaries[0].student_filter,
      total_students: grandTotalStudents,
      total_present: grandPresent,
      total_absent: grandAbsent,
      overall_percentage: parseFloat(grandPct),
      sections: summaries[0].sections,
    }
    y = drawSummaryBlock(doc, mergedSummary, y)
  } else {
    y = drawSummaryBlock(doc, summaries[0], y)
  }

  // Attention section
  y = drawAttentionSection(doc, allSections, y)

  // Signatures
  y = drawSignatures(doc, y)

  // ─── PHASE 3: Draw footers (after all content is placed) ─────────────────
  // jsPDF doesn't have native page numbering, so we draw footers on all pages
  const totalPagesCount = doc.getNumberOfPages()
  for (let p = 1; p <= totalPagesCount; p++) {
    doc.setPage(p)
    drawFooter(doc, reportId, p, totalPagesCount)
  }

  // Save
  const filename = summaries.length === 1
    ? `attendance_report_${summaries[0].date}.pdf`
    : `attendance_report_${summaries[0].date}_to_${summaries[summaries.length - 1].date}.pdf`
  doc.save(filename)
}
