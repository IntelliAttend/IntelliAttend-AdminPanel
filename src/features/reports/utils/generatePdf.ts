import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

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

export function generateAttendancePdf(data: DailySummaryData) {
  const doc = new jsPDF('p', 'mm', 'a4')
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 15

  let y = margin

  // ── Header ──────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(INSTITUTION_NAME, pageWidth / 2, y, { align: 'center' })
  y += 6

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text(INSTITUTION_SUBTITLE, pageWidth / 2, y, { align: 'center' })
  y += 8

  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text(DEPARTMENT, pageWidth / 2, y, { align: 'center' })
  y += 10

  // ── Report Title ────────────────────────────────────────────────
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.text('DAILY ATTENDANCE / ABSENTEES REPORT', pageWidth / 2, y, { align: 'center' })
  y += 8

  // ── Date ────────────────────────────────────────────────────────
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  const dateLabel = `Date: ${formatDate(data.date)}`
  doc.text(dateLabel, pageWidth / 2, y, { align: 'center' })
  y += 3

  // Student filter context
  const filterLabel = data.student_filter === 'active' ? '(Active Students)' : data.student_filter === 'detained' ? '(Detained Cohort)' : '(All Enrolled Students)'
  doc.setFontSize(8)
  doc.setTextColor(120, 120, 120)
  doc.text(filterLabel, pageWidth / 2, y, { align: 'center' })
  doc.setTextColor(0, 0, 0)
  y += 8

  // ── Separator ───────────────────────────────────────────────────
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.5)
  doc.line(margin, y, pageWidth - margin, y)
  y += 6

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
    didDrawPage: (hookData) => {
      y = hookData.cursor?.y ?? y
    },
  })

  y = (doc as any).lastAutoTable?.finalY + 10 || y + 10

  // ── Department Summary ──────────────────────────────────────────
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.5)
  doc.line(margin, y, pageWidth - margin, y)
  y += 7

  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text('DEPARTMENT SUMMARY', margin, y)
  y += 8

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
    didDrawPage: (hookData) => {
      y = hookData.cursor?.y ?? y
    },
  })

  y = (doc as any).lastAutoTable?.finalY + 10 || y + 10

  // ── Sections Requiring Attention ────────────────────────────────
  const attentionSections = sortedSections.filter((sec) => sec.percentage < 75)

  if (attentionSections.length > 0) {
    if (y > 240) {
      doc.addPage()
      y = margin
    }

    doc.setDrawColor(239, 68, 68)
    doc.setLineWidth(0.5)
    doc.line(margin, y, pageWidth - margin, y)
    y += 7

    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(239, 68, 68)
    doc.text('SECTIONS REQUIRING ATTENTION (Below 75% Attendance)', margin, y)
    doc.setTextColor(0, 0, 0)
    y += 7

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
      didDrawPage: (hookData) => {
        y = hookData.cursor?.y ?? y
      },
    })

    y = (doc as any).lastAutoTable?.finalY + 10 || y + 10
  }

  // ── Footer ──────────────────────────────────────────────────────
  const footerY = doc.internal.pageSize.getHeight() - 20

  doc.setDrawColor(180, 180, 180)
  doc.setLineWidth(0.3)
  doc.line(margin, footerY, pageWidth - margin, footerY)

  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(140, 140, 140)
  doc.text(`Generated on ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, margin, footerY + 5)
  doc.text('IntelliAttend — Attendance Management System', pageWidth - margin, footerY + 5, { align: 'right' })

  // ── Signature Lines ─────────────────────────────────────────────
  const sigY = footerY - 18
  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(0, 0, 0)

  doc.text('Class Advisor', margin + 20, sigY, { align: 'center' })
  doc.line(margin, sigY + 1, margin + 40, sigY + 1)

  doc.text('HOD', pageWidth / 2, sigY, { align: 'center' })
  doc.line(pageWidth / 2 - 20, sigY + 1, pageWidth / 2 + 20, sigY + 1)

  doc.text('Principal', pageWidth - margin - 20, sigY, { align: 'center' })
  doc.line(pageWidth - margin - 40, sigY + 1, pageWidth - margin, sigY + 1)

  // ── Save ────────────────────────────────────────────────────────
  const filename = `attendance_report_${data.date}.pdf`
  doc.save(filename)
}
