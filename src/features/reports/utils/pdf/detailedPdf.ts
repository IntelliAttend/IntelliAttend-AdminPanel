import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import collegeCrestUrl from '../../../../assets/college_crest.png?url'
import appLogoUrl from '../../../../assets/logo_square.png?url'
import {
  BRAND_TEAL,
  BRAND_NAVY,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
  TEXT_MUTED,
  BORDER_COLOR,
  BORDER_LIGHT,
  BG_ALT_ROW,
  REPORT_TITLE_DETAILED,
  DEFAULT_DEPARTMENT,
} from './config'
import {
  generateReportId,
  formatDateShort,
  filterLabel,
  fetchAssetAsBase64,
  getPctColor,
} from './helpers'
import {
  drawPageBorder,
  drawWatermark,
  drawPageHeader,
  drawFooter,
} from './primitives'
import { distributeTrailingGaps, MIN_DISTRIBUTABLE_GAP } from './spacing'
import type { DetailedReportData, SectionDetailData } from './types'

export async function generateDetailedAttendancePdf(
  data: DetailedReportData,
  options?: { reportTitle?: string; preview?: boolean },
): Promise<string | void> {
  if (!data || !data.sections || data.sections.length === 0) {
    alert('No detailed student attendance records available to generate dossier.')
    return
  }

  // Pre-load logos
  const [collegeLogoBase64, appLogoBase64] = await Promise.all([
    fetchAssetAsBase64(collegeCrestUrl),
    fetchAssetAsBase64(appLogoUrl),
  ])

  // Determine orientation based on dates length
  const dateCount = data.dates.length
  const orientation = dateCount > 6 ? 'landscape' : 'portrait'

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  })

  const pw = doc.internal.pageSize.getWidth()
  const ph = doc.internal.pageSize.getHeight()
  const margin = { top: 26, bottom: 24, left: orientation === 'landscape' ? 24 : 26, right: orientation === 'landscape' ? 24 : 26 }
  const usable = ph - margin.bottom - 12
  const footerTop = ph - margin.bottom + 2 // footer hairline y

  const reportTitle = options?.reportTitle || REPORT_TITLE_DETAILED
  const dateLabel =
    data.dates.length > 1
      ? `${formatDateShort(data.dates[0])} to ${formatDateShort(data.dates[data.dates.length - 1])} (${data.dates.length} Days)`
      : formatDateShort(data.dates[0] || new Date().toISOString().slice(0, 10))

  const filterLbl = filterLabel(data.studentFilter)
  const reportId = generateReportId(data.dates[0] || '20260910', data.studentFilter, 'DET')

  // Iterate over sections
  data.sections.forEach((sec: SectionDetailData, secIdx: number) => {
    if (secIdx > 0) {
      doc.addPage()
    }

    // Page 1 of this section: Draw Full Header
    let y = drawPageHeader(doc, {
      collegeLogoBase64,
      appLogoBase64,
      department: data.department || DEFAULT_DEPARTMENT,
      reportTitle: `${reportTitle} \u2014 ${sec.sectionName}`,
      dateLabel,
      filterLabel: filterLbl,
      reportId,
      overallPercentage: sec.overallStats.averagePercentage,
      isFull: true,
    })

    // Section Meta Strip
    doc.setFillColor(241, 245, 249)
    doc.setDrawColor(...BORDER_COLOR)
    doc.setLineWidth(0.25)
    doc.roundedRect(margin.left, y, pw - margin.left - margin.right, 7, 1, 1, 'FD')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...BRAND_NAVY)
    doc.text(`Roster: ${sec.sectionName}   |   Enrolled: ${sec.students.length}`, margin.left + 4, y + 4.6)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...TEXT_SECONDARY)
    const statsText = `Eligible (>=75%): ${sec.overallStats.eligibleCount}   |   Condonation (65-74%): ${sec.overallStats.condonationCount}   |   Shortage (<65%): ${sec.overallStats.detainedCount}`
    doc.text(statsText, pw - margin.right - 4, y + 4.6, { align: 'right' })

    y += 11

    // Build Table Headers
    const headers = ['S.No', 'Roll Number', 'Student Name']
    sec.dates.forEach((d) => {
      headers.push(formatDateShort(d).slice(0, 5)) // DD-MM
    })
    headers.push('Present', 'Total', 'Index %')

    // Fixed column widths so date/stat columns never starve the name column and
    // the "Index %" header never wraps/overlaps in wide (landscape) matrices.
    const dateW = orientation === 'landscape' ? 8.5 : 10
    const columnStyles: Record<number, Record<string, unknown>> = {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: orientation === 'landscape' ? 30 : 26, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 'auto', halign: 'left' },
    }
    for (let i = 3; i < 3 + sec.dates.length; i++) {
      columnStyles[i] = { cellWidth: dateW, halign: 'center' }
    }
    const statStart = 3 + sec.dates.length
    columnStyles[statStart] = { cellWidth: 13, halign: 'center' }
    columnStyles[statStart + 1] = { cellWidth: 13, halign: 'center' }
    columnStyles[statStart + 2] = { cellWidth: 15, halign: 'center' }

    // Build Table Rows
    const rows = sec.students.map((st, sIdx) => {
      const row = [
        String(sIdx + 1),
        st.rollNumber,
        st.studentName,
      ]

      sec.dates.forEach((d) => {
        const raw = (st.attendanceByDate[d] || '-').toLowerCase()
        const status = raw === 'present' || raw.startsWith('p') ? 'P' : raw === 'absent' || raw.startsWith('a') ? 'A' : '-'
        row.push(status)
      })

      row.push(
        String(st.totalPresent),
        String(st.totalClasses),
        `${st.percentage.toFixed(1)}%`,
      )
      return row
    })

    // Render Student Table via autoTable
    autoTable(doc, {
      startY: y,
      head: [headers],
      body: rows,
      margin: { left: margin.left, right: margin.right, bottom: margin.bottom + 2 },
      styles: {
        font: 'helvetica',
        fontSize: orientation === 'landscape' ? 8 : 7.5,
        cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 },
        textColor: TEXT_PRIMARY,
        lineColor: BORDER_LIGHT,
        lineWidth: 0.2,
        valign: 'middle',
      },
      headStyles: {
        fillColor: BRAND_TEAL,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: orientation === 'landscape' ? 8 : 7.5,
        cellPadding: { top: 2.4, bottom: 2.4, left: 2, right: 2 },
        halign: 'center',
      },
      alternateRowStyles: {
        fillColor: BG_ALT_ROW,
      },
      columnStyles,
      didParseCell(cellData) {
        // Date status cells styling
        const dateStartIndex = 3
        const dateEndIndex = 3 + sec.dates.length
        if (cellData.section === 'body') {
          if (cellData.column.index >= dateStartIndex && cellData.column.index < dateEndIndex) {
            cellData.cell.styles.halign = 'center'
            const val = cellData.cell.raw as string
            if (val === 'P') {
              cellData.cell.styles.textColor = [16, 149, 106]
              cellData.cell.styles.fontStyle = 'bold'
            } else if (val === 'A') {
              cellData.cell.styles.textColor = [220, 38, 38]
              cellData.cell.styles.fontStyle = 'bold'
            } else {
              cellData.cell.styles.textColor = TEXT_MUTED
            }
          }

          // Percentage column
          if (cellData.column.index === headers.length - 1) {
            cellData.cell.styles.halign = 'center'
            const st = sec.students[cellData.row.index]
            if (st) {
              cellData.cell.styles.textColor = getPctColor(st.percentage)
              cellData.cell.styles.fontStyle = 'bold'
            }
          }
        }
      },
    })

    y = (doc as any).lastAutoTable.finalY + 8

    // Section Signature block — balance whitespace on the final page
    const detailedSigH = 20 // local height estimate for the 2-col signature block

    if (y + detailedSigH + MIN_DISTRIBUTABLE_GAP > usable) {
      doc.addPage()
      y = margin.top + 10
    }

    const freshGaps = distributeTrailingGaps(y, [detailedSigH], footerTop)
    y += freshGaps[0]

    // Two signatures: Class Advisor and HOD
    const sigLineW = 40
    const col1X = margin.left + 35
    const col2X = pw - margin.right - 35

    doc.setDrawColor(...BORDER_COLOR)
    doc.setLineWidth(0.35)
    doc.line(col1X - sigLineW / 2, y + 8, col1X + sigLineW / 2, y + 8)
    doc.line(col2X - sigLineW / 2, y + 8, col2X + sigLineW / 2, y + 8)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(...BRAND_NAVY)
    doc.text('Class Advisor / Faculty Incharge', col1X, y + 12, { align: 'center' })
    doc.text('Head of Department', col2X, y + 12, { align: 'center' })

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    doc.setTextColor(...TEXT_MUTED)
    doc.text('Date: ___ / ___ / ______', col1X, y + 15.5, { align: 'center' })
    doc.text('Date: ___ / ___ / ______', col2X, y + 15.5, { align: 'center' })
  })

  // Final Pass: Apply watermarks, borders, and footers across every page
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    drawWatermark(doc, collegeLogoBase64, appLogoBase64)
    drawPageBorder(doc)
    drawFooter(doc, reportId, p, totalPages)
  }

  // Document Metadata
  doc.setProperties({
    title: `${reportTitle} - Student Attendance Dossier`,
    subject: 'Granular Student-level Attendance Audit',
    author: 'IntelliAttend Campus Platform',
    creator: 'IntelliAttend PDF Engine v2.4.0',
    keywords: 'detailed, students, audit, mrcet, intelliattend',
  })

  // Save PDF (or return a preview URL when requested)
  if (options?.preview) {
    return window.URL.createObjectURL(new Blob([doc.output('arraybuffer')], { type: 'application/pdf' }))
  }
  const fileDate = data.dates.length > 0 ? data.dates[0] : 'export'
  const fileName = `IntelliAttend_Detailed_${fileDate}_${data.studentFilter}.pdf`
  doc.save(fileName)
}
