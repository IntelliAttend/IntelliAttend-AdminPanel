/** Fee payment receipt on the Admin Panel standard bordered print template. */
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  PRINT_LIGHT,
  PRINT_NAVY,
  drawStandardFooter,
  drawStandardHeader,
  drawStandardSignatures,
  drawStandardWatermark,
  loadColorPrintLogo,
  loadInstitutionPrintLogo,
  loadPrintLogo,
  printAmountInWords,
  printMoney,
  printShortDate,
  type PrintInstitution,
} from '@shared/print/standardPrint'
import type { FeeReceipt } from '../hooks/useFees'

export interface FeeReceiptContext {
  studentName?: string | null
  headName?: string | null
  receivedFrom?: string | null
  academicYear?: string | null
}

const MODE_LABEL: Record<string, string> = {
  cash: 'Cash',
  cheque: 'Cheque',
  upi: 'UPI',
  bank_transfer: 'Bank Transfer',
  transfer: 'Bank Transfer',
  card: 'Card',
  online: 'Online',
}

function labelValue(doc: jsPDF, label: string, value: string, x: number, y: number, colonX: number) {
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...PRINT_NAVY)
  doc.text(label, x, y)
  doc.text(':', colonX, y)
  doc.setFont('helvetica', 'bold')
  doc.text(value, colonX + 4, y)
}

export function generateFeeReceiptPdf(
  receipt: FeeReceipt,
  institution: PrintInstitution | null | undefined,
  context: FeeReceiptContext = {},
): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const width = doc.internal.pageSize.getWidth()

  let y = drawStandardHeader(doc, institution, 'FEES RECEIPT VOUCHER', '(Student Copy)', receipt.received_at)
  drawStandardWatermark(doc)

  const modeLabel = MODE_LABEL[receipt.mode] ?? receipt.mode
  const particulars = context.headName || receipt.period_label || 'Fee Payment'
  const academicYear = context.academicYear || receipt.period_label || '—'

  // Left meta block (receipt no / student / particulars) + right summary box.
  const leftX = 14
  const colonX = 52
  let rowY = y + 4
  labelValue(doc, 'Receipt No.', receipt.number, leftX, rowY, colonX)
  rowY += 6
  labelValue(doc, 'Student Name', context.studentName || context.receivedFrom || '—', leftX, rowY, colonX)
  rowY += 6
  labelValue(doc, 'Particulars', particulars, leftX, rowY, colonX)
  y = rowY + 4

  const boxW = 72
  const boxX = width - 14 - boxW
  const boxY = y - 18
  doc.setDrawColor(...PRINT_NAVY)
  doc.setLineWidth(0.35)
  doc.rect(boxX, boxY, boxW, 16)
  doc.line(boxX, boxY + 8, boxX + boxW, boxY + 8)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...PRINT_NAVY)
  doc.text('Receipt Date', boxX + 4, boxY + 5.5)
  doc.text(':', boxX + 34, boxY + 5.5)
  doc.setFont('helvetica', 'bold')
  doc.text(printShortDate(receipt.received_at), boxX + 38, boxY + 5.5)
  doc.setFont('helvetica', 'normal')
  doc.text('Academic Year', boxX + 4, boxY + 13.5)
  doc.text(':', boxX + 34, boxY + 13.5)
  doc.setFont('helvetica', 'bold')
  doc.text(academicYear, boxX + 38, boxY + 13.5)

  y += 4

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['Particulars', 'Amount (Rs.)']],
    body: [[particulars, printMoney(receipt.amount).replace('Rs. ', '')]],
    foot: [['Total', printMoney(receipt.amount)]],
    styles: { fontSize: 10, cellPadding: { top: 5, bottom: 5, left: 3, right: 3 }, textColor: PRINT_NAVY },
    headStyles: { fillColor: [220, 233, 247], textColor: PRINT_NAVY, fontStyle: 'bold' },
    footStyles: { fillColor: PRINT_LIGHT, textColor: PRINT_NAVY, fontStyle: 'bold' },
    columnStyles: { 0: { halign: 'left' }, 1: { halign: 'right', cellWidth: 55 } },
    theme: 'grid',
    tableLineColor: PRINT_NAVY,
    tableLineWidth: 0.35,
  })

  const tableBottom = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y
  const wordsY = tableBottom + 14
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(...PRINT_NAVY)
  doc.text(
    `Amount in words: ${printAmountInWords(receipt.amount).replace('Rupees', 'INR')}`,
    14,
    wordsY,
  )

  const receivedY = wordsY + 8
  doc.setDrawColor(...PRINT_NAVY)
  doc.setLineWidth(0.35)
  doc.line(14, receivedY - 5, width - 14, receivedY - 5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Received Thru', 14, receivedY + 2)
  doc.text(':', 52, receivedY + 2)
  doc.setFont('helvetica', 'bold')
  doc.text(modeLabel, 56, receivedY + 2)

  drawStandardSignatures(doc, receivedY + 10, ['Collected By', 'Verified By', 'Authorised Signatory'])

  drawStandardFooter(doc, 'IntelliAttend Fees — system generated fee receipt')
  return doc
}

export async function openFeeReceiptPdf(
  receipt: FeeReceipt,
  institution: PrintInstitution | null | undefined,
  context: FeeReceiptContext = {},
) {
  await Promise.all([loadPrintLogo(), loadColorPrintLogo(), loadInstitutionPrintLogo(institution?.logo_url)])
  const doc = generateFeeReceiptPdf(receipt, institution, context)
  window.open(doc.output('bloburl'), '_blank', 'noopener,noreferrer')
}

export async function downloadFeeReceiptPdf(
  receipt: FeeReceipt,
  institution: PrintInstitution | null | undefined,
  context: FeeReceiptContext = {},
) {
  await Promise.all([loadPrintLogo(), loadColorPrintLogo(), loadInstitutionPrintLogo(institution?.logo_url)])
  generateFeeReceiptPdf(receipt, institution, context).save(
    `${receipt.number.replace(/[^A-Za-z0-9._-]/g, '-')}.pdf`,
  )
}
