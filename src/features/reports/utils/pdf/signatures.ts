import jsPDF from 'jspdf'
import {
  BRAND_NAVY,
  TEXT_SECONDARY,
  TEXT_MUTED,
  BORDER_COLOR,
  MARGIN,
} from './config'

export function estimateSignaturesHeight(): number {
  return 31
}

export function drawSignatureBlock(doc: jsPDF, y: number): number {
  const pw = doc.internal.pageSize.getWidth()
  const left = MARGIN.left
  const right = pw - MARGIN.right
  const totalW = right - left

  // Three signature columns
  const colW = totalW / 3
  const roles = [
    { title: 'Class Advisor / Faculty Incharge', dept: 'AI & ML Department' },
    { title: 'Head of Department', dept: 'Dept. of AI & ML, MRCET' },
    { title: 'Principal / Academic Dean', dept: 'MRCET Hyderabad' },
  ]

  // Signature baseline (shared across all three columns)
  const sigLineY = y + 16

  roles.forEach((r, idx) => {
    const colCenter = left + idx * colW + colW / 2
    const lineW = 38
    const lineLeft = colCenter - lineW / 2
    const lineRight = colCenter + lineW / 2

    // Signature dotted/solid line
    doc.setDrawColor(...BORDER_COLOR)
    doc.setLineWidth(0.35)
    doc.line(lineLeft, sigLineY, lineRight, sigLineY)

    // Role title
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(...BRAND_NAVY)
    doc.text(r.title, colCenter, sigLineY + 4, { align: 'center' })

    // Department sub-label
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    doc.setTextColor(...TEXT_SECONDARY)
    doc.text(r.dept, colCenter, sigLineY + 7.5, { align: 'center' })

    // Date placeholder
    doc.setFontSize(6)
    doc.setTextColor(...TEXT_MUTED)
    doc.text('Date: ___ / ___ / ______', colCenter, sigLineY + 11, { align: 'center' })
  })

  return y + 27
}