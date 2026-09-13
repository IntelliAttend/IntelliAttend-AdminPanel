import jsPDF from 'jspdf'
import collegeCrestUrl from '../../../assets/college_crest.png?url'
import appLogoUrl from '../../../assets/logo_square.png?url'
import {
  PAGE_W,
  PAGE_H,
  MARGIN,
  BRAND_NAVY,
  REPORT_TITLE_SUMMARY,
  DEFAULT_DEPARTMENT,
  MAX_TABLES_PER_PAGE,
} from './pdf/config'
import {
  generateReportId,
  formatDateShort,
  formatDateLong,
  filterLabel,
  fetchAssetAsBase64,
} from './pdf/helpers'
import {
  drawPageBorder,
  drawWatermark,
  drawPageHeader,
  drawFooter,
} from './pdf/primitives'
import {
  drawSectionTable,
  drawDayTotal,
  drawSummaryBlock,
  drawAttentionSection,
  estimateTableHeight,
  estimateDayTotalHeight,
  estimateSummaryHeight,
  estimateAttentionHeight,
} from './pdf/tables'
import { drawSignatureBlock, estimateSignaturesHeight } from './pdf/signatures'
import { distributeTrailingGaps, MIN_DISTRIBUTABLE_GAP } from './pdf/spacing'
import type { DailySummaryData, SectionSummary } from './pdf/types'

// Re-export types for backward compatibility
export type { DailySummaryData, SectionSummary } from './pdf/types'

export interface GeneratePdfOptions {
  department?: string
  reportTitle?: string
  /** When true, returns a blob URL of the PDF instead of triggering a download. */
  preview?: boolean
}

export async function generateAttendancePdf(
  summaries: DailySummaryData[],
  options?: GeneratePdfOptions,
): Promise<string | void> {
  if (!summaries || summaries.length === 0) {
    alert('No attendance data available to generate PDF.')
    return
  }

  // Sort summaries chronologically
  const sorted = [...summaries].sort((a, b) => a.date.localeCompare(b.date))
  const isMultiDay = sorted.length > 1

  const dateLabel = isMultiDay
    ? `${formatDateShort(sorted[0].date)} to ${formatDateShort(sorted[sorted.length - 1].date)} (${sorted.length} Days)`
    : formatDateLong(sorted[0].date)

  const filterLbl = filterLabel(sorted[0].student_filter)
  const reportId = generateReportId(sorted[0].date, sorted[0].student_filter)
  const department = options?.department || DEFAULT_DEPARTMENT
  const reportTitle = options?.reportTitle || REPORT_TITLE_SUMMARY

  // Compute Grand Totals across all days
  let grandTotalStudents = 0
  let grandTotalPresent = 0
  let grandTotalAbsent = 0

  sorted.forEach((day) => {
    grandTotalStudents += day.total_students
    grandTotalPresent += day.total_present
    grandTotalAbsent += day.total_absent
  })

  const grandOverallPct =
    grandTotalStudents > 0
      ? Math.round((grandTotalPresent / grandTotalStudents) * 1000) / 10
      : 0

  // Pre-load branded logos
  const [collegeLogoBase64, appLogoBase64] = await Promise.all([
    fetchAssetAsBase64(collegeCrestUrl),
    fetchAssetAsBase64(appLogoUrl),
  ])

  // Initialize jsPDF document (A4 portrait)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const pw = doc.internal.pageSize.getWidth() || PAGE_W
  const ph = doc.internal.pageSize.getHeight() || PAGE_H
  const footerTop = ph - MARGIN.bottom + 2 // footer hairline y (drawn at y-3 from footerTop)
  const contentLimit = footerTop - MIN_DISTRIBUTABLE_GAP

  // Page 1 Header
  let y = drawPageHeader(doc, {
    collegeLogoBase64,
    appLogoBase64,
    department,
    reportTitle,
    dateLabel,
    filterLabel: filterLbl,
    reportId,
    overallPercentage: grandOverallPct,
    isFull: true,
  })

  // Render each day's attendance
  let tablesOnPage = 0
  for (let i = 0; i < sorted.length; i++) {
    const day = sorted[i]
    const tableH = estimateTableHeight(day.sections.length)
    const dayTotalH = isMultiDay ? estimateDayTotalHeight() : 0
    const needed = (isMultiDay ? 10 : 0) + tableH + dayTotalH

    if (i > 0 && tablesOnPage >= MAX_TABLES_PER_PAGE) {
      // Hard cap: never more than two section tables on a page
      doc.addPage()
      y = drawPageHeader(doc, {
        collegeLogoBase64,
        appLogoBase64,
        department,
        reportTitle,
        dateLabel,
        filterLabel: filterLbl,
        reportId,
        isFull: false,
      })
      tablesOnPage = 0
    } else if (y + needed > contentLimit && i > 0) {
      doc.addPage()
      y = drawPageHeader(doc, {
        collegeLogoBase64,
        appLogoBase64,
        department,
        reportTitle,
        dateLabel,
        filterLabel: filterLbl,
        reportId,
        isFull: false,
      })
      tablesOnPage = 0
    }

    if (isMultiDay) {
      // Clean date banner for multi-day
      doc.setFillColor(241, 245, 249)
      doc.roundedRect(MARGIN.left, y, pw - MARGIN.left - MARGIN.right, 6.5, 1, 1, 'F')
      doc.setFontSize(8)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...BRAND_NAVY)
      doc.text(
        `Session Date: ${formatDateLong(day.date)} \u2014 Day ${i + 1} of ${sorted.length}`,
        MARGIN.left + 3.5,
        y + 4.3,
      )
      y += 8.5
    }

    // Section table
    y = drawSectionTable(doc, day.sections, y)
    tablesOnPage += 1

    // Day subtotal if multi-day
    if (isMultiDay) {
      y = drawDayTotal(doc, day, y)
    }
  }

  // ─── END SUMMARY + ATTENTION + SIGNATURES KEEP-TOGETHER ──────────────────────
  // Collect attention sections across all days
  const allSections: SectionSummary[] = []
  sorted.forEach((day) => allSections.push(...day.sections))
  const redCount = allSections.filter((s) => s.percentage < 65 && s.sessions_count > 0).length
  const nrCount = allSections.filter(
    (s) => s.sessions_count === 0 && s.present === 0 && s.absent === 0,
  ).length

  const sumH = estimateSummaryHeight()
  const attH = estimateAttentionHeight(redCount, nrCount)
  const sigH = estimateSignaturesHeight()
  const totalTrailingNeeded = sumH + attH + sigH + 8

  if (y + totalTrailingNeeded > contentLimit) {
    doc.addPage()
    y = drawPageHeader(doc, {
      collegeLogoBase64,
      appLogoBase64,
      department,
      reportTitle,
      dateLabel,
      filterLabel: filterLbl,
      reportId,
      isFull: false,
    })
  }

  // Balance remaining whitespace before the bottom-anchored footer
  const gaps = distributeTrailingGaps(y, [sumH, attH, sigH], footerTop)

  // Draw Cumulative Summary Block
  y += gaps[0]
  y = drawSummaryBlock(
    doc,
    grandTotalStudents,
    grandTotalPresent,
    grandTotalAbsent,
    grandOverallPct,
    y,
    isMultiDay ? 'CONSOLIDATED AUDIT SUMMARY (ACROSS ALL DATES)' : 'DAY ATTENDANCE AUDIT SUMMARY',
  )

  // Draw Attention Section if needed
  if (redCount > 0 || nrCount > 0) {
    // Unique sections for attention
    const uniqueSecMap = new Map<string, SectionSummary>()
    allSections.forEach((s) => {
      if (!uniqueSecMap.has(s.section_id)) {
        uniqueSecMap.set(s.section_id, s)
      }
    })
    y += gaps[1]
    y = drawAttentionSection(doc, Array.from(uniqueSecMap.values()), y)
  }

  // Draw Signatures Block — re-anchored to the actual cursor so the block ends
  // consistently ~FOOT_GAP above the footer, even though the trailer's segment
  // height estimates drift by a few mm.
  const sigGap = distributeTrailingGaps(y, [sigH], footerTop)[0]
  y += sigGap
  drawSignatureBlock(doc, y)

  // ─── FINAL PASS: WATERMARKS, BORDERS, AND FOOTERS ON ALL PAGES ─────────────
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    drawWatermark(doc, collegeLogoBase64, appLogoBase64)
    drawPageBorder(doc)
    drawFooter(doc, reportId, p, totalPages)
  }

  // PDF Metadata
  doc.setProperties({
    title: `${reportTitle} - ${dateLabel}`,
    subject: `Official Attendance Audit Record (${filterLbl})`,
    author: 'IntelliAttend Campus Platform',
    creator: 'IntelliAttend PDF Engine v2.4.0',
    keywords: 'attendance, report, mrcet, intelliattend, audit, autonomous',
  })

  // Download File (or return a preview URL when requested)
  if (options?.preview) {
    return window.URL.createObjectURL(new Blob([doc.output('arraybuffer')], { type: 'application/pdf' }))
  }
  const fileDate = isMultiDay
    ? `${sorted[0].date}_to_${sorted[sorted.length - 1].date}`
    : sorted[0].date
  const fileName = `IntelliAttend_Summary_${fileDate}_${sorted[0].student_filter}.pdf`
  doc.save(fileName)
}
