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
} from './pdf/config'
import {
  generateReportId,
  formatDateShort,
  formatDateLong,
  filterLabel,
  fetchAssetAsBase64,
  getPctColor,
} from './pdf/helpers'
import {
  drawPageBorder,
  drawWatermark,
  drawPageHeader,
  drawFooter,
} from './pdf/primitives'
import {
  drawSectionTable,
  drawCompactSectionTable,
  drawDayTotal,
  drawSummaryBlock,
  drawTrendChart,
  drawYearGroupHeader,
  drawAttentionSection,
  estimateTableHeight,
  estimateDayTotalHeight,
  estimateSummaryHeight,
  estimateTrendHeight,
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

// ─── HELPER: extract year from section name ───────────────────────────────────
function extractYear(sectionName: string): string {
  // Match year suffix like _2029, _2026, _2025 etc.
  const m = sectionName.match(/_(\d{4})$/)
  if (m) return `Year ${m[1]}`
  // Match semester patterns like II, III, IV embedded in name
  const sem = sectionName.match(/\b(I{1,3}V?|V)\b/)
  if (sem) {
    const map: Record<string, string> = { I: '1st Year', II: '2nd Year', III: '3rd Year', IV: '4th Year', V: '5th Year' }
    return map[sem[1]] || 'Academic Year'
  }
  return ''
}

// ─── HELPER: group sections by year ───────────────────────────────────────────
function groupByYear(sections: SectionSummary[]): Map<string, SectionSummary[]> {
  const groups = new Map<string, SectionSummary[]>()
  for (const sec of sections) {
    const year = extractYear(sec.section_name)
    const key = year || 'Other'
    const arr = groups.get(key) || []
    arr.push(sec)
    groups.set(key, arr)
  }
  return groups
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
  const dateCount = sorted.length
  const isMultiDay = dateCount > 1

  const dateLabel = isMultiDay
    ? `${formatDateShort(sorted[0].date)} to ${formatDateShort(sorted[sorted.length - 1].date)} (${dateCount} Days)`
    : formatDateLong(sorted[0].date)

  const filterLbl = filterLabel(sorted[0].student_filter)
  const reportId = generateReportId(sorted[0].date, sorted[0].student_filter)
  const department = options?.department || DEFAULT_DEPARTMENT
  const reportTitle = options?.reportTitle || REPORT_TITLE_SUMMARY

  // ─── LAYOUT TIER DECISION ────────────────────────────────────────────────
  const tier: 'short' | 'medium' | 'long' = dateCount <= 7 ? 'short' : dateCount <= 30 ? 'medium' : 'long'
  const isLandscape = tier !== 'short'

  // ─── PRELOAD LOGOS ───────────────────────────────────────────────────────
  const [collegeLogoBase64, appLogoBase64] = await Promise.all([
    fetchAssetAsBase64(collegeCrestUrl),
    fetchAssetAsBase64(appLogoUrl),
  ])

  // ─── INIT DOCUMENT ───────────────────────────────────────────────────────
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const pw = doc.internal.pageSize.getWidth() || PAGE_W
  const ph = doc.internal.pageSize.getHeight() || PAGE_H
  const footerTop = ph - MARGIN.bottom + 2
  const contentLimit = footerTop - MIN_DISTRIBUTABLE_GAP

  // ─── COMPUTE GRAND TOTALS & AGGREGATED SECTIONS ──────────────────────────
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

  // Aggregate per-section across all days for correct critical-flag calculation
  const sectionAggMap = new Map<string, {
    section_id: string
    section_name: string
    total_students: number
    total_present: number
    total_absent: number
    recorded_days: number
  }>()

  sorted.forEach((day) => {
    day.sections.forEach((sec) => {
      const existing = sectionAggMap.get(sec.section_id)
      const recorded = sec.sessions_count > 0
      if (existing) {
        existing.total_students = Math.max(existing.total_students, sec.total_students)
        if (recorded) {
          existing.total_present += sec.present
          existing.total_absent += sec.absent
          existing.recorded_days += 1
        }
      } else {
        sectionAggMap.set(sec.section_id, {
          section_id: sec.section_id,
          section_name: sec.section_name,
          total_students: sec.total_students,
          total_present: recorded ? sec.present : 0,
          total_absent: recorded ? sec.absent : 0,
          recorded_days: recorded ? 1 : 0,
        })
      }
    })
  })

  const aggregatedSections: SectionSummary[] = Array.from(sectionAggMap.values()).map((agg) => ({
    section_id: agg.section_id,
    section_name: agg.section_name,
    total_students: agg.total_students,
    present: agg.recorded_days > 0 ? Math.round(agg.total_present / agg.recorded_days) : 0,
    absent: agg.recorded_days > 0 ? Math.round(agg.total_absent / agg.recorded_days) : 0,
    percentage: agg.total_students > 0 && agg.recorded_days > 0
      ? (agg.total_present / (agg.total_students * agg.recorded_days)) * 100
      : 0,
    sessions_count: agg.recorded_days,
  }))

  const redCount = aggregatedSections.filter((s) => s.percentage < 65 && s.sessions_count > 0).length
  const nrCount = aggregatedSections.filter(
    (s) => s.sessions_count === 0 && s.present === 0 && s.absent === 0,
  ).length

  // ─── PAGE 1: HEADER ──────────────────────────────────────────────────────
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

  // ─── HELPER: new continuation page ───────────────────────────────────────
  const newPage = () => {
    doc.addPage()
    return drawPageHeader(doc, {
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

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER: SHORT (1–7 days) — Current layout, portrait, one table per day
  // ═══════════════════════════════════════════════════════════════════════════
  if (tier === 'short') {
    for (let i = 0; i < sorted.length; i++) {
      const day = sorted[i]
      const tableH = estimateTableHeight(day.sections.length)
      const dayTotalH = isMultiDay ? estimateDayTotalHeight() : 0
      const bannerH = isMultiDay ? 10 : 0
      const needed = bannerH + tableH + dayTotalH

      if (i > 0 && y + needed > contentLimit) {
        y = newPage()
      }

      if (isMultiDay) {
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

      y = drawSectionTable(doc, day.sections, y)

      if (isMultiDay) {
        y = drawDayTotal(doc, day, y)
      }
    }

    // ─── TRAILING: Summary + Attention + Signatures ────────────────────────
    const sumH = estimateSummaryHeight()
    const attH = estimateAttentionHeight(redCount, nrCount)
    const sigH = estimateSignaturesHeight()
    const totalTrailing = sumH + attH + sigH + 8

    if (y + totalTrailing > contentLimit) {
      y = newPage()
    }

    const gaps = distributeTrailingGaps(y, [sumH, attH, sigH], footerTop)
    y += gaps[0]
    y = drawSummaryBlock(doc, grandTotalStudents, grandTotalPresent, grandTotalAbsent, grandOverallPct, y,
      isMultiDay ? 'CONSOLIDATED AUDIT SUMMARY (ACROSS ALL DATES)' : 'DAY ATTENDANCE AUDIT SUMMARY')

    if (redCount > 0 || nrCount > 0) {
      y += gaps[1]
      y = drawAttentionSection(doc, aggregatedSections, y)
    }

    const sigGap = distributeTrailingGaps(y, [sigH], footerTop)[0]
    y += sigGap
    drawSignatureBlock(doc, y)
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER: MEDIUM (8–30 days) — Landscape, summary+trend first, grouped tables
  // ═══════════════════════════════════════════════════════════════════════════
  if (tier === 'medium') {
    // ─── PAGE 2: Summary + Trend ───────────────────────────────────────────
    y = newPage()

    const sumH = estimateSummaryHeight()
    const trendDays = sorted.map((d) => ({
      date: d.date,
      pct: d.total_students > 0 ? (d.total_present / d.total_students) * 100 : 0,
    }))
    const trendH = estimateTrendHeight(trendDays.length)

    // Summary block
    y = drawSummaryBlock(doc, grandTotalStudents, grandTotalPresent, grandTotalAbsent, grandOverallPct, y,
      'CONSOLIDATED AUDIT SUMMARY (ACROSS ALL DATES)')

    // Trend chart
    if (y + trendH <= contentLimit) {
      y = drawTrendChart(doc, trendDays, y)
    } else {
      y = newPage()
      y = drawTrendChart(doc, trendDays, y)
    }

    // Year-grouped section summary
    const yearGroups = groupByYear(aggregatedSections)
    for (const [yearLabel] of yearGroups) {
      if (yearGroups.size > 1 && yearLabel !== 'Other') {
        if (y + 20 > contentLimit) y = newPage()
        y = drawYearGroupHeader(doc, yearLabel, y)
      }
    }

    // ─── DAY TABLES (grouped, multiple per page) ──────────────────────────
    for (let i = 0; i < sorted.length; i++) {
      const day = sorted[i]
      const bannerH = 10
      const tableH = estimateTableHeight(day.sections.length)
      const dayTotalH = estimateDayTotalHeight()
      const needed = bannerH + tableH + dayTotalH

      if (y + needed > contentLimit) {
        y = newPage()
      }

      // Date banner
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

      y = drawSectionTable(doc, day.sections, y)
      y = drawDayTotal(doc, day, y)
    }

    // ─── FINAL: Consolidated Audit + Attention + Signatures ────────────────
    const attH = estimateAttentionHeight(redCount, nrCount)
    const sigH = estimateSignaturesHeight()
    const finalNeeded = sumH + attH + sigH + 8

    if (y + finalNeeded > contentLimit) {
      y = newPage()
    }

    const finalGaps = distributeTrailingGaps(y, [sumH, attH, sigH], footerTop)
    y += finalGaps[0]
    y = drawSummaryBlock(doc, grandTotalStudents, grandTotalPresent, grandTotalAbsent, grandOverallPct, y,
      'CONSOLIDATED AUDIT SUMMARY (ACROSS ALL DATES)')

    if (redCount > 0 || nrCount > 0) {
      y += finalGaps[1]
      y = drawAttentionSection(doc, aggregatedSections, y)
    }

    const sigGap2 = distributeTrailingGaps(y, [sigH], footerTop)[0]
    y += sigGap2
    drawSignatureBlock(doc, y)
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER: LONG (31+ days) — Landscape, summary+trend first, compact appendix
  // ═══════════════════════════════════════════════════════════════════════════
  if (tier === 'long') {
    // ─── PAGE 2: Summary + Trend ───────────────────────────────────────────
    y = newPage()

    const trendDays = sorted.map((d) => ({
      date: d.date,
      pct: d.total_students > 0 ? (d.total_present / d.total_students) * 100 : 0,
    }))
    const trendH = estimateTrendHeight(trendDays.length)

    y = drawSummaryBlock(doc, grandTotalStudents, grandTotalPresent, grandTotalAbsent, grandOverallPct, y,
      'CONSOLIDATED AUDIT SUMMARY (ACROSS ALL DATES)')

    if (y + trendH <= contentLimit) {
      y = drawTrendChart(doc, trendDays, y)
    } else {
      y = newPage()
      y = drawTrendChart(doc, trendDays, y)
    }

    // Critical flags
    if (redCount > 0 || nrCount > 0) {
      if (y + 20 > contentLimit) y = newPage()
      y = drawAttentionSection(doc, aggregatedSections, y)
    }

    // ─── COMPACT APPENDIX: All day tables ─────────────────────────────────
    // Section header
    if (y + 12 > contentLimit) y = newPage()
    doc.setFontSize(8.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...BRAND_NAVY)
    doc.text('DAILY ATTENDANCE BREAKDOWN (APPENDIX)', MARGIN.left, y)
    y += 5

    for (let i = 0; i < sorted.length; i++) {
      const day = sorted[i]
      const bannerH = 7
      const tableH = estimateTableHeight(day.sections.length, true)
      const dayTotalH = 7
      const needed = bannerH + tableH + dayTotalH

      if (y + needed > contentLimit) {
        y = newPage()
      }

      // Compact date banner
      doc.setFillColor(241, 245, 249)
      doc.roundedRect(MARGIN.left, y, pw - MARGIN.left - MARGIN.right, 5.5, 1, 1, 'F')
      doc.setFontSize(7)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...BRAND_NAVY)
      doc.text(
        `${formatDateLong(day.date)} \u2014 Day ${i + 1}/${sorted.length}`,
        MARGIN.left + 3,
        y + 3.7,
      )

      // Day percentage on right
      const dayPct = day.total_students > 0 ? (day.total_present / day.total_students) * 100 : 0
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7)
      doc.setTextColor(...getPctColor(dayPct))
      doc.text(`${dayPct.toFixed(1)}%`, pw - MARGIN.right - 3, y + 3.7, { align: 'right' })

      y += 6.5

      y = drawCompactSectionTable(doc, day.sections, y)

      // Compact day total
      doc.setFillColor(248, 250, 252)
      doc.roundedRect(MARGIN.left, y, pw - MARGIN.left - MARGIN.right, 5, 1, 1, 'F')
      doc.setFontSize(6.5)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...BRAND_NAVY)
      doc.text(`Enrolled: ${day.total_students}  |  Present: ${day.total_present}  |  Absent: ${day.total_absent}`, MARGIN.left + 3, y + 3.3)
      doc.setTextColor(...getPctColor(dayPct))
      doc.text(`${dayPct.toFixed(1)}%`, pw - MARGIN.right - 3, y + 3.3, { align: 'right' })
      y += 7
    }

    // ─── FINAL: Signatures on last page only ──────────────────────────────
    const sigH = estimateSignaturesHeight()
    if (y + sigH + 8 > contentLimit) {
      y = newPage()
    }
    const sigGap = distributeTrailingGaps(y, [sigH], footerTop)[0]
    y += sigGap
    drawSignatureBlock(doc, y)
  }

  // ─── FINAL PASS: WATERMARKS, BORDERS, AND FOOTERS ON ALL PAGES ──────────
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
