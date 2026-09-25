import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  BRAND_TEAL,
  BRAND_NAVY,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
  TEXT_MUTED,
  BORDER_COLOR,
  BORDER_LIGHT,
  BG_ALT_ROW,
  AMBER,
  RED,
  MARGIN,
} from './config'
import { getShortSectionName, isNotRecorded, getPctColor, formatDateShort } from './helpers'
import type { SectionSummary } from './types'

// ─── HEIGHT ESTIMATION HELPERS ───────────────────────────────────────────────
export function estimateTableHeight(numSections: number, compact = false): number {
  const rowH = compact ? 5.2 : 6.5
  const headerH = compact ? 7 : 10
  return headerH + numSections * rowH + 4
}

export function estimateDayTotalHeight(): number {
  return 10
}

export function estimateSummaryHeight(): number {
  // Metric cards: title + 14mm cards height + padding
  return 6 + 15 + 6
}

export function estimateTrendHeight(numDays: number): number {
  // Title + bar chart area: each day gets ~4mm bar + label
  if (numDays <= 0) return 0
  return 6 + 4 + numDays * 4.5 + 4
}

export function estimateAttentionHeight(redCount: number, notRecCount: number): number {
  if (redCount === 0 && notRecCount === 0) return 0
  let h = 6
  if (redCount > 0) h += 5 + redCount * 4.5
  if (notRecCount > 0) h += 5 + notRecCount * 4.5
  return h + 6
}

// ─── SECTION TABLE ───────────────────────────────────────────────────────────
export function drawSectionTable(
  doc: jsPDF,
  sections: SectionSummary[],
  startY: number,
): number {
  const headers = [['S.No', 'Section', 'Enrolled', 'Present', 'Absent', 'Attendance %']]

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
      fontSize: 8.5,
      cellPadding: { top: 2.2, bottom: 2.2, left: 3, right: 3 },
      textColor: TEXT_PRIMARY,
      lineColor: BORDER_LIGHT,
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: BRAND_TEAL,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: { top: 2.8, bottom: 2.8, left: 3, right: 3 },
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: BG_ALT_ROW,
    },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      1: { cellWidth: 'auto', halign: 'left', fontStyle: 'bold' },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 24, halign: 'center' },
      4: { cellWidth: 24, halign: 'center' },
      5: { cellWidth: 32, halign: 'center', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'head') {
        if ([0, 2, 3, 4, 5].includes(data.column.index)) {
          data.cell.styles.halign = 'center'
        }
      }
      if (data.section === 'body' && data.column.index === 5) {
        const rowIdx = data.row.index
        const sec = sections[rowIdx]
        if (sec) {
          if (isNotRecorded(sec)) {
            data.cell.styles.textColor = TEXT_MUTED
            data.cell.styles.fontStyle = 'italic'
          } else {
            data.cell.styles.textColor = getPctColor(sec.percentage)
            data.cell.styles.fontStyle = 'bold'
          }
        }
      }
      if (data.section === 'body' && data.column.index === 3) {
        const sec = sections[data.row.index]
        if (sec && !isNotRecorded(sec) && sec.present > 0) {
          data.cell.styles.textColor = [16, 149, 106]
        }
      }
      if (data.section === 'body' && data.column.index === 4) {
        const sec = sections[data.row.index]
        if (sec && !isNotRecorded(sec) && sec.absent > 0) {
          data.cell.styles.textColor = [220, 38, 38]
        }
      }
    },
  })

  return (doc as any).lastAutoTable.finalY + 5
}

// ─── COMPACT SECTION TABLE (for appendix in 31+ day reports) ─────────────────
export function drawCompactSectionTable(
  doc: jsPDF,
  sections: SectionSummary[],
  startY: number,
): number {
  const headers = [['#', 'Section', 'P%', 'P', 'A']]

  const body = sections.map((sec, idx) => {
    const shortName = getShortSectionName(sec.section_name)
    const nr = isNotRecorded(sec)
    return [
      String(idx + 1),
      shortName,
      nr ? 'N/R' : `${sec.percentage.toFixed(0)}%`,
      nr ? '\u2014' : String(sec.present),
      nr ? '\u2014' : String(sec.absent),
    ]
  })

  autoTable(doc, {
    startY,
    head: headers,
    body,
    margin: { left: MARGIN.left, right: MARGIN.right },
    styles: {
      font: 'helvetica',
      fontSize: 6.5,
      cellPadding: { top: 1.2, bottom: 1.2, left: 2, right: 2 },
      textColor: TEXT_PRIMARY,
      lineColor: BORDER_LIGHT,
      lineWidth: 0.15,
      valign: 'middle',
    },
    headStyles: {
      fillColor: BRAND_TEAL,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 6.5,
      cellPadding: { top: 1.5, bottom: 1.5, left: 2, right: 2 },
      halign: 'center',
    },
    alternateRowStyles: {
      fillColor: BG_ALT_ROW,
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 'auto', halign: 'left', fontStyle: 'bold' },
      2: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 14, halign: 'center' },
      4: { cellWidth: 14, halign: 'center' },
    },
    didParseCell(data) {
      if (data.section === 'head') {
        data.cell.styles.halign = 'center'
      }
      if (data.section === 'body' && data.column.index === 2) {
        const sec = sections[data.row.index]
        if (sec) {
          if (isNotRecorded(sec)) {
            data.cell.styles.textColor = TEXT_MUTED
            data.cell.styles.fontStyle = 'italic'
          } else {
            data.cell.styles.textColor = getPctColor(sec.percentage)
            data.cell.styles.fontStyle = 'bold'
          }
        }
      }
    },
  })

  return (doc as any).lastAutoTable.finalY + 3
}

// ─── DAY TOTAL ROW (For Multi-Date Reports) ──────────────────────────────────
export function drawDayTotal(
  doc: jsPDF,
  dayData: {
    total_students: number
    total_present: number
    total_absent: number
    overall_percentage: number
    sections?: { sessions_count: number }[]
  },
  y: number,
): number {
  const pw = doc.internal.pageSize.getWidth()
  const contentW = pw - MARGIN.left - MARGIN.right

  const anyRecorded = (dayData.sections || []).some((s) => s.sessions_count > 0)

  doc.setFillColor(241, 245, 249) // Slate 100
  doc.setDrawColor(...BORDER_COLOR)
  doc.setLineWidth(0.25)
  doc.roundedRect(MARGIN.left, y, contentW, 6.5, 1, 1, 'FD')

  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...BRAND_NAVY)
  doc.text('Day Subtotal Aggregate', MARGIN.left + 4, y + 4.3)

  const right = pw - MARGIN.right - 4

  if (!anyRecorded) {
    // No attendance was submitted for this date — never imply "all absent" or
    // "0%" on a day that was simply not recorded.
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(7.5)
    doc.setTextColor(...TEXT_MUTED)
    doc.text('Attendance Not Recorded', right, y + 4.3, { align: 'right' })
    return y + 9.5
  }

  const pct = dayData.overall_percentage
  const pctCol = getPctColor(pct)

  doc.text(`${pct.toFixed(1)}%`, right, y + 4.3, { align: 'right' })
  doc.setTextColor(...pctCol)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...TEXT_SECONDARY)
  doc.text(
    `Enrolled: ${dayData.total_students}   |   Present: ${dayData.total_present}   |   Absent: ${dayData.total_absent}`,
    right - 26,
    y + 4.3,
    { align: 'right' },
  )

  return y + 9.5
}

// ─── SUMMARY BLOCK (Metric Cards with Bank Statement Finish) ─────────────────
export function drawSummaryBlock(
  doc: jsPDF,
  totalStudents: number,
  totalPresent: number,
  totalAbsent: number,
  overallPct: number,
  y: number,
  title = 'CUMULATIVE ATTENDANCE AUDIT SUMMARY',
): number {
  const pw = doc.internal.pageSize.getWidth()
  const contentW = pw - MARGIN.left - MARGIN.right

  // Section title
  doc.setFontSize(8.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...BRAND_NAVY)
  doc.text(title, MARGIN.left, y)

  y += 3.5

  // 4 Cards Layout
  const gap = 3.5
  const cardW = (contentW - gap * 3) / 4
  const cardH = 13.5

  const cards = [
    { label: 'TOTAL ENROLLED', val: String(totalStudents), color: BRAND_NAVY, bg: [248, 250, 252] as [number, number, number] },
    { label: 'ATTENDED SESSIONS', val: String(totalPresent), color: [16, 149, 106] as [number, number, number], bg: [240, 253, 244] as [number, number, number] },
    { label: 'ABSENT SESSIONS', val: String(totalAbsent), color: [220, 38, 38] as [number, number, number], bg: [254, 242, 242] as [number, number, number] },
    { label: 'NET ATTENDANCE', val: `${overallPct.toFixed(1)}%`, color: getPctColor(overallPct), bg: [240, 253, 250] as [number, number, number] },
  ]

  cards.forEach((c, i) => {
    const cardX = MARGIN.left + i * (cardW + gap)
    // Background
    doc.setFillColor(...c.bg)
    doc.setDrawColor(...BORDER_COLOR)
    doc.setLineWidth(0.25)
    doc.roundedRect(cardX, y, cardW, cardH, 1.2, 1.2, 'FD')

    // Top subtle color bar
    doc.setFillColor(...c.color)
    doc.roundedRect(cardX, y, cardW, 1.2, 0.8, 0.8, 'F')

    // Label
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6)
    doc.setTextColor(...TEXT_SECONDARY)
    doc.text(c.label, cardX + cardW / 2, y + 4.8, { align: 'center' })

    // Value
    doc.setFontSize(10.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...c.color)
    doc.text(c.val, cardX + cardW / 2, y + 10.5, { align: 'center' })
  })

  return y + cardH + 6
}

// ─── DAY-BY-DAY ATTENDANCE TREND (Horizontal Bar Chart) ──────────────────────
export function drawTrendChart(
  doc: jsPDF,
  days: { date: string; pct: number }[],
  y: number,
): number {
  if (days.length === 0) return y

  const pw = doc.internal.pageSize.getWidth()
  const contentW = pw - MARGIN.left - MARGIN.right

  doc.setFontSize(8.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...BRAND_NAVY)
  doc.text('DAY-BY-DAY ATTENDANCE TREND', MARGIN.left, y)
  y += 5

  const barAreaW = contentW - 50 // leave room for date labels on left
  const barH = 2.8
  const rowH = 4.5
  const maxPct = Math.max(...days.map((d) => d.pct), 100)

  days.forEach((d, i) => {
    const rowY = y + i * rowH

    // Date label
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6)
    doc.setTextColor(...TEXT_SECONDARY)
    doc.text(formatDateShort(d.date), MARGIN.left + 38, rowY + barH, { align: 'right' })

    // Bar background
    const barX = MARGIN.left + 42
    doc.setFillColor(241, 245, 249)
    doc.roundedRect(barX, rowY, barAreaW, barH, 0.8, 0.8, 'F')

    // Bar fill
    const fillW = (d.pct / maxPct) * barAreaW
    if (fillW > 0) {
      doc.setFillColor(...getPctColor(d.pct))
      doc.roundedRect(barX, rowY, Math.max(fillW, 1.5), barH, 0.8, 0.8, 'F')
    }

    // Percentage label
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6)
    doc.setTextColor(...getPctColor(d.pct))
    doc.text(`${d.pct.toFixed(1)}%`, barX + barAreaW + 2, rowY + barH)
  })

  return y + days.length * rowH + 4
}

// ─── YEAR GROUP HEADER ────────────────────────────────────────────────────────
export function drawYearGroupHeader(
  doc: jsPDF,
  yearLabel: string,
  y: number,
): number {
  const pw = doc.internal.pageSize.getWidth()
  const contentW = pw - MARGIN.left - MARGIN.right

  doc.setFillColor(240, 253, 250) // Teal 50
  doc.setDrawColor(...BORDER_COLOR)
  doc.setLineWidth(0.25)
  doc.roundedRect(MARGIN.left, y, contentW, 7, 1, 1, 'FD')

  // Teal left accent bar
  doc.setFillColor(...BRAND_TEAL)
  doc.roundedRect(MARGIN.left, y, 2, 7, 0.5, 0.5, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...BRAND_NAVY)
  doc.text(yearLabel, MARGIN.left + 6, y + 4.5)

  return y + 9
}

// ─── ATTENTION SECTION (Actionable Insights) ─────────────────────────────────
export function drawAttentionSection(
  doc: jsPDF,
  sections: SectionSummary[],
  y: number,
): number {
  const redSections = sections.filter((s) => !isNotRecorded(s) && s.percentage < 65)
  const notRecorded = sections.filter((s) => isNotRecorded(s))

  if (redSections.length === 0 && notRecorded.length === 0) return y

  const pw = doc.internal.pageSize.getWidth()
  const contentW = pw - MARGIN.left - MARGIN.right

  doc.setFontSize(8.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...BRAND_NAVY)
  doc.text('CRITICAL ATTENTION & REGULATORY COMPLIANCE FLAGS', MARGIN.left, y)
  y += 3.5

  if (redSections.length > 0) {
    const boxH = 4 + redSections.length * 4.5
    doc.setFillColor(254, 242, 242) // red 50
    doc.setDrawColor(254, 202, 202) // red 200
    doc.setLineWidth(0.25)
    doc.roundedRect(MARGIN.left, y, contentW, boxH, 1, 1, 'FD')

    // Red left accent bar
    doc.setFillColor(...RED)
    doc.roundedRect(MARGIN.left, y, 2, boxH, 0.5, 0.5, 'F')

    doc.setFontSize(7)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...RED)
    doc.text('CRITICAL LOW ATTENDANCE (<65% Threshold) \u2014 Requires Academic Counseling:', MARGIN.left + 5, y + 3.2)

    redSections.forEach((s, idx) => {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(...TEXT_PRIMARY)
      const lineY = y + 7 + idx * 4.5
      doc.text(`\u2022  ${getShortSectionName(s.section_name)}`, MARGIN.left + 7, lineY)

      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...RED)
      doc.text(`${s.percentage.toFixed(1)}% (${s.present}/${s.total_students} present)`, pw - MARGIN.right - 5, lineY, { align: 'right' })
    })

    y += boxH + 3
  }

  if (notRecorded.length > 0) {
    const boxH = 4 + notRecorded.length * 4.5
    doc.setFillColor(255, 251, 235) // amber 50
    doc.setDrawColor(253, 230, 138) // amber 200
    doc.setLineWidth(0.25)
    doc.roundedRect(MARGIN.left, y, contentW, boxH, 1, 1, 'FD')

    // Amber left accent bar
    doc.setFillColor(...AMBER)
    doc.roundedRect(MARGIN.left, y, 2, boxH, 0.5, 0.5, 'F')

    doc.setFontSize(7)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...AMBER)
    doc.text('PENDING RECORDINGS (0 Sessions Submitted):', MARGIN.left + 5, y + 3.2)

    notRecorded.forEach((s, idx) => {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(...TEXT_PRIMARY)
      const lineY = y + 7 + idx * 4.5
      doc.text(`\u2022  ${getShortSectionName(s.section_name)}`, MARGIN.left + 7, lineY)

      doc.setFont('helvetica', 'italic')
      doc.setTextColor(...TEXT_MUTED)
      doc.text('No attendance submitted today', pw - MARGIN.right - 5, lineY, { align: 'right' })
    })

    y += boxH + 3
  }

  return y + 2
}
