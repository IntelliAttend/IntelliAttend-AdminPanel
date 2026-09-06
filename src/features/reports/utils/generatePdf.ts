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

const INSTITUTION_NAME = 'MALLA REDDY COLLEGE OF ENGINEERING AND TECHNOLOGY'
const INSTITUTION_SUBTITLE = '(An UGC Autonomous Institution)'
const DEPARTMENT = 'DEPARTMENT OF ARTIFICIAL INTELLIGENCE AND MACHINE LEARNING'

const formatDate = (dateStr: string) => {
  const d = new Date(dateStr + 'T00:00:00')
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}-${month}-${year}`
}

const getShortSectionName = (name: string) => {
  const m = name.match(/(?:.*_)?([A-Z]+)_(\d)([A-E])$/)
  if (!m) return name
  return `${m[2]}${['', 'I', 'II', 'III', 'IV', 'V'][parseInt(m[2])] || m[2]}-${m[3]}`
}

async function fetchLogoBase64(): Promise<string> {
  const res = await fetch(logoUrl)
  const blob = await res.blob()
  return new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result as string)
    reader.readAsDataURL(blob)
  })
}

function drawWatermark(doc: jsPDF, logoBase64: string) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  doc.saveGraphicsState()
  const gstate = new (doc as any).GState({ opacity: 0.06 })
  doc.setGState(gstate)
  doc.addImage(logoBase64, 'PNG', pageWidth / 2 - 40, pageHeight / 2 - 40, 80, 80)
  doc.restoreGraphicsState()
}

function drawFooter(doc: jsPDF) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 15
  const footerY = pageHeight - 18

  doc.setDrawColor(200, 200, 200)
  doc.setLineWidth(0.3)
  doc.line(margin, footerY, pageWidth - margin, footerY)

  doc.setFontSize(7)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(150, 150, 150)
  doc.text(`Generated on ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, margin, footerY + 4)
  doc.text('Intelligent Campus Platform', pageWidth - margin, footerY + 4, { align: 'right' })
}

function drawHeader(doc: jsPDF, data: DailySummaryData, logoBase64: string) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 15

  let y = margin

  // Logo
  doc.addImage(logoBase64, 'PNG', pageWidth / 2 - 10, y - 2, 20, 15)
  y += 16

  // Institution
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(0, 0, 0)
  doc.text(INSTITUTION_NAME, pageWidth / 2, y, { align: 'center' })
  y += 5

  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.text(INSTITUTION_SUBTITLE, pageWidth / 2, y, { align: 'center' })
  y += 7

  // Department
  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.text(DEPARTMENT, pageWidth / 2, y, { align: 'center' })
  y += 8

  // Title
  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text('DAILY ATTENDANCE / ABSENTEES REPORT', pageWidth / 2, y, { align: 'center' })
  y += 7

  // Date
  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.text(`Date: ${formatDate(data.date)}`, pageWidth / 2, y, { align: 'center' })
  y += 4

  // Filter label
  const filterLabel = data.student_filter === 'active' ? '(Active Students)' : data.student_filter === 'detained' ? '(Detained Cohort)' : '(All Enrolled Students)'
  doc.setFontSize(7)
  doc.setTextColor(120, 120, 120)
  doc.text(filterLabel, pageWidth / 2, y, { align: 'center' })
  doc.setTextColor(0, 0, 0)
  y += 5

  // Separator
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.5)
  doc.line(margin, y, pageWidth - margin, y)
  y += 5

  return y
}

export async function generateAttendancePdf(data: DailySummaryData) {
  const logoBase64 = await fetchLogoBase64()
  const doc = new jsPDF('p', 'mm', 'a4')
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 15

  // ── Metadata ────────────────────────────────────────────────────
  doc.setProperties({
    title: `Attendance Report - ${formatDate(data.date)}`,
    subject: 'Daily Attendance / Absentees Report',
    author: 'Intelligent Campus Platform',
    creator: 'IntelliAttend PDF Engine',
    keywords: 'attendance, report, daily, absentee',
  })

  // Draw watermark on first page
  drawWatermark(doc, logoBase64)

  // ── Header (first page only) ────────────────────────────────────
  let y = drawHeader(doc, data, logoBase64)

  // ── Sort sections by year and section ────────────────────────────
  const sortedSections = [...data.sections].sort((a, b) => {
    const aMatch = a.section_name.match(/(?:.*_)?([A-Z]+)_(\d)([A-E])$/)
    const bMatch = b.section_name.match(/(?:.*_)?([A-Z]+)_(\d)([A-E])$/)
    if (aMatch && bMatch) {
      const yearDiff = parseInt(aMatch[2]) - parseInt(bMatch[2])
      if (yearDiff !== 0) return yearDiff
      return aMatch[3].localeCompare(bMatch[3])
    }
    return a.section_name.localeCompare(b.section_name)
  })

  // ── Main Table ──────────────────────────────────────────────────
  const tableHeaders = [['S.No', 'Section', 'Total Students', 'Present', 'Absent', 'Attendance %']]

  const tableBody = sortedSections.map((sec, idx) => {
    const shortName = getShortSectionName(sec.section_name)
    return [
      String(idx + 1),
      shortName,
      String(sec.total_students),
      String(sec.present),
      String(sec.absent),
      `${sec.percentage.toFixed(1)}%`,
    ]
  })

  autoTable(doc, {
    startY: y,
    head: tableHeaders,
    body: tableBody,
    margin: { left: margin, right: margin },
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 3,
      halign: 'center',
      valign: 'middle',
      lineWidth: 0.3,
      lineColor: [180, 180, 180],
    },
    headStyles: {
      fillColor: [13, 148, 136],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'center',
      cellPadding: 4,
    },
    bodyStyles: {
      halign: 'center',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { halign: 'center', cellPadding: 2, cellWidth: 15 },
      1: { halign: 'left', fontStyle: 'bold', cellWidth: 28 },
      2: { halign: 'center', cellWidth: 30 },
      3: { halign: 'center', cellWidth: 25 },
      4: { halign: 'center', cellWidth: 22 },
      5: { halign: 'center', cellWidth: 30 },
    },
    didDrawPage: () => {
      drawWatermark(doc, logoBase64)
      drawFooter(doc)
    },
  })

  y = (doc as any).lastAutoTable?.finalY + 8 || y + 8

  // ── Department Summary ──────────────────────────────────────────
  if (y > pageHeight - 65) {
    doc.addPage()
    drawWatermark(doc, logoBase64)
    drawFooter(doc)
    y = margin + 5
  }

  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.5)
  doc.line(margin, y, pageWidth - margin, y)
  y += 6

  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.text('DEPARTMENT SUMMARY', margin, y)
  y += 7

  const summaryData = [
    ['Total Students', data.total_students.toLocaleString('en-IN')],
    ['Present', data.total_present.toLocaleString('en-IN')],
    ['Absent', data.total_absent.toLocaleString('en-IN')],
    ['Overall Attendance', `${data.overall_percentage.toFixed(1)}%`],
  ]

  autoTable(doc, {
    startY: y,
    body: summaryData,
    margin: { left: margin, right: margin },
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 10,
      cellPadding: 4,
      lineWidth: 0.2,
      lineColor: [200, 200, 200],
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 55, halign: 'left' },
      1: { fontStyle: 'bold', cellWidth: 40, halign: 'left' },
    },
    didDrawPage: () => {
      drawWatermark(doc, logoBase64)
      drawFooter(doc)
    },
  })

  y = (doc as any).lastAutoTable?.finalY + 8 || y + 8

  // ── Sections Requiring Attention ────────────────────────────────
  const attentionSections = sortedSections.filter((sec) => sec.percentage < 75)

  if (attentionSections.length > 0) {
    if (y > pageHeight - 70) {
      doc.addPage()
      drawWatermark(doc, logoBase64)
      drawFooter(doc)
      y = margin + 5
    }

    doc.setDrawColor(239, 68, 68)
    doc.setLineWidth(0.5)
    doc.line(margin, y, pageWidth - margin, y)
    y += 6

    doc.setFontSize(9)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(239, 68, 68)
    doc.text('SECTIONS REQUIRING ATTENTION (Below 75% Attendance)', margin, y)
    doc.setTextColor(0, 0, 0)
    y += 6

    const attentionHeaders = [['Section', 'Present / Total', 'Attendance %', 'Absent']]

    const attentionBody = attentionSections.map((sec) => {
      const shortName = getShortSectionName(sec.section_name)
      return [
        shortName,
        `${sec.present} / ${sec.total_students}`,
        `${sec.percentage.toFixed(1)}%`,
        String(sec.absent),
      ]
    })

    autoTable(doc, {
      startY: y,
      head: attentionHeaders,
      body: attentionBody,
      margin: { left: margin, right: margin },
      styles: {
        font: 'helvetica',
        fontSize: 9,
        cellPadding: 3,
        halign: 'center',
        lineWidth: 0.3,
        lineColor: [239, 68, 68],
      },
      headStyles: {
        fillColor: [239, 68, 68],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      bodyStyles: {
        halign: 'center',
      },
      columnStyles: {
        0: { halign: 'left', fontStyle: 'bold', cellWidth: 28 },
        1: { cellWidth: 40 },
        2: { cellWidth: 35 },
        3: { cellWidth: 25 },
      },
      didDrawPage: () => {
        drawWatermark(doc, logoBase64)
        drawFooter(doc)
      },
    })

    y = (doc as any).lastAutoTable?.finalY + 8 || y + 8
  }

  // ── Signature Lines ─────────────────────────────────────────────
  if (y > pageHeight - 35) {
    doc.addPage()
    drawWatermark(doc, logoBase64)
    drawFooter(doc)
    y = margin + 5
  }

  y += 5

  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(0, 0, 0)

  doc.text('Class Advisor', margin + 20, y, { align: 'center' })
  doc.line(margin, y + 1, margin + 40, y + 1)

  doc.text('HOD', pageWidth / 2, y, { align: 'center' })
  doc.line(pageWidth / 2 - 20, y + 1, pageWidth / 2 + 20, y + 1)

  doc.text('Principal', pageWidth - margin - 20, y, { align: 'center' })
  doc.line(pageWidth - margin - 40, y + 1, pageWidth - margin, y + 1)

  // ── Save ────────────────────────────────────────────────────────
  const filename = `attendance_report_${data.date}.pdf`
  doc.save(filename)
}
