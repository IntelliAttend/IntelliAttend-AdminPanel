/** Printable A4 vouchers and voucher-list exports (client-side jsPDF). */
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { Voucher, VoucherDetail } from '../types'
import {
  PRINT_BORDER,
  PRINT_LIGHT,
  PRINT_NAVY,
  PRINT_TEAL,
  drawStandardFooter,
  drawStandardHeader,
  drawStandardWatermark,
  loadColorPrintLogo,
  loadInstitutionPrintLogo,
  loadPrintLogo,
  printAmountInWords,
  printField as field,
  printMoney,
  printShortDate,
  type PrintInstitution,
} from '@shared/print/standardPrint'

export type PdfInstitution = PrintInstitution
export const money = printMoney
export const shortDate = printShortDate
export const amountInWords = printAmountInWords

const NAVY = PRINT_NAVY
const LIGHT = PRINT_LIGHT
const BORDER = PRINT_BORDER
const TEAL = PRINT_TEAL

const TYPE_LABEL: Record<string, string> = {
  PAYMENT: 'PAYMENT VOUCHER',
  RECEIPT: 'VOUCHER RECEIVED',
  CONTRA: 'CONTRA VOUCHER',
  JOURNAL: 'JOURNAL VOUCHER',
  DEBIT_NOTE: 'DEBIT NOTE',
  CREDIT_NOTE: 'CREDIT NOTE',
}

const MODE_LABEL: Record<string, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  UPI: 'UPI',
  NEFT: 'NEFT',
  RTGS: 'RTGS',
  OTHER: 'Other',
}

function drawHeader(
  doc: jsPDF,
  institution: PdfInstitution | null | undefined,
  title: string,
  subtitle?: string,
  sessionDate?: string | null,
): number {
  return drawStandardHeader(doc, institution, title, subtitle, sessionDate)
}

/** Label : value row with ruled blank, exactly as the reference voucher slip. */
function slipRow(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  colonX: number,
  y: number,
  endX: number,
) {
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.setTextColor(...NAVY)
  doc.text(label, x, y)
  doc.text(':', colonX, y)
  doc.setFont('helvetica', 'bold')
  const valueX = colonX + 3.5
  const lines = doc.splitTextToSize(value || '—', endX - valueX)
  doc.text(lines, valueX, y)
  doc.setDrawColor(...NAVY)
  doc.setLineWidth(0.3)
  const firstLineEnd = valueX + doc.getTextWidth(String(lines[0] || ''))
  doc.line(valueX, y + 1.8, lines.length > 1 ? Math.min(endX, firstLineEnd + 3) : endX, y + 1.8)
  return y + lines.length * 5
}

function drawFooter(doc: jsPDF) {
  drawStandardFooter(doc, 'IntelliAttend Accounts — system generated voucher')
}

function dueBusinessLine(voucher: VoucherDetail) {
  return (
    voucher.lines.find((line) => line.account_type !== 'CASH' && line.account_type !== 'BANK') ??
    voucher.lines[0]
  )
}

export function generateVoucherPdf(
  voucher: VoucherDetail,
  institution?: PdfInstitution | null,
): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const width = doc.internal.pageSize.getWidth()
  const business = dueBusinessLine(voucher)
  const cashBank = voucher.lines.find(
    (line) => line.account_type === 'CASH' || line.account_type === 'BANK',
  )
  const isReceipt = voucher.voucher_type === 'RECEIPT'
  let y = drawHeader(
    doc,
    institution,
    `${TYPE_LABEL[voucher.voucher_type] || 'VOUCHER'}`,
    undefined,
    voucher.voucher_date,
  )
  drawStandardWatermark(doc)

  // Reference slip fields, filled from the voucher entry data.
  const labelX = 14
  const colonX = 52
  const endX = 196
  y += 5
  y = slipRow(doc, 'Voucher No.', voucher.voucher_no, labelX, colonX, y, endX)
  const dateText = voucher.voucher_date
    ? voucher.voucher_date.slice(0, 10).split('-').reverse().join(' / ')
    : '—'
  slipRow(doc, 'Date', dateText, 202, 216, y - 3.5, width - 14)
  y += 3.5
  y = slipRow(doc, 'Payee Type', voucher.payee_type_name || '—', labelX, colonX, y, endX)
  y += 3.5
  y = slipRow(
    doc,
    isReceipt ? 'Received From' : voucher.voucher_type === 'PAYMENT' ? 'Paid To' : 'Party',
    voucher.party_name || '—',
    labelX,
    colonX,
    y,
    endX,
  )
  y += 3.5
  y = slipRow(doc, 'Amount (Rs.)', money(voucher.total_debit), labelX, colonX, y, endX)
  y += 3.5
  y = slipRow(doc, 'Amount In Words', amountInWords(voucher.total_debit), labelX, colonX, y, endX)
  y += 3.5
  y = slipRow(
    doc,
    'For',
    voucher.description || [business?.head_name, business?.account_name].filter(Boolean).join(' — ') || '—',
    labelX,
    colonX,
    y,
    endX,
  )
  y += 6

  // Remaining voucher-entry details in a compact three-column grid.
  const colW = (width - 28 - 16) / 3
  const colX = [14, 14 + colW + 8, 14 + (colW + 8) * 2]
  let gridY = y
  gridY += field(doc, 'Head of Account', business?.head_name || '—', colX[0], gridY, colW)
  gridY += 1.5
  gridY += field(doc, 'Ledger Account', business?.account_name || '—', colX[0], gridY, colW)
  let gridY2 = y
  gridY2 += field(doc, 'Debit Account', voucher.debit_account_name || business?.account_name || '—', colX[1], gridY2, colW)
  gridY2 += 1.5
  gridY2 += field(doc, 'Credit Account', voucher.credit_account_name || cashBank?.account_name || '—', colX[1], gridY2, colW)
  let gridY3 = y
  gridY3 += field(doc, 'Mode of Payment', MODE_LABEL[voucher.payment_mode] || voucher.payment_mode, colX[2], gridY3, colW)
  gridY3 += 1.5
  gridY3 += field(doc, 'Reference No.', voucher.reference_no || '—', colX[2], gridY3, colW)
  gridY3 += 1.5
  gridY3 += field(doc, 'Status', voucher.status.replaceAll('_', ' '), colX[2], gridY3, colW)
  let gridY1b = gridY
  gridY1b += 1.5
  gridY1b += field(doc, 'Created By', voucher.created_by_name || voucher.created_by || '—', colX[0], gridY1b, colW)
  y = Math.max(gridY1b, gridY2, gridY3) + 4

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['Account', 'Head', 'Debit (Rs.)', 'Credit (Rs.)']],
    body: voucher.lines.map((line) => [
      `${line.account_name}${line.account_code ? ` (${line.account_code})` : ''}`,
      line.head_name || line.head_code || '—',
      line.debit ? money(line.debit) : '—',
      line.credit ? money(line.credit) : '—',
    ]),
    foot: [[
      'Total',
      '',
      money(voucher.total_debit),
      money(voucher.total_credit),
    ]],
    styles: { fontSize: 8, cellPadding: 1.9, textColor: NAVY },
    headStyles: { fillColor: [220, 233, 247], textColor: NAVY, fontStyle: 'bold' },
    footStyles: { fillColor: LIGHT, textColor: NAVY, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 252, 255] },
    theme: 'grid',
    tableLineColor: BORDER,
    tableLineWidth: 0.15,
  })

  const afterTable = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10
  const signatureTop = afterTable + 4

  // Amount box bottom-left (reference slip), signatures to its right.
  doc.setDrawColor(...TEAL)
  doc.setLineWidth(0.5)
  doc.roundedRect(14, signatureTop - 2, 78, 15, 2, 2)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...TEAL)
  doc.text('Rs.', 19, signatureTop + 8.5)
  doc.setFontSize(11)
  doc.setTextColor(...NAVY)
  doc.text(money(voucher.total_debit).replace('Rs. ', ''), 88, signatureTop + 8.5, { align: 'right' })

  const signLabels = ['Prepared By', 'Verified By', isReceipt ? 'Received By' : 'Authorised Signatory']
  const signX = 104
  const slotW = (width - signX - 14) / signLabels.length
  signLabels.forEach((label, index) => {
    const x = signX + slotW * index
    doc.setDrawColor(...NAVY)
    doc.setLineWidth(0.35)
    doc.line(x + 6, signatureTop + 8, x + slotW - 6, signatureTop + 8)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...NAVY)
    doc.text(label, x + slotW / 2, signatureTop + 13.5, { align: 'center' })
  })

  drawFooter(doc)
  return doc
}

export async function openVoucherPdf(voucher: VoucherDetail, institution?: PdfInstitution | null) {
  await Promise.all([loadPrintLogo(), loadColorPrintLogo(), loadInstitutionPrintLogo(institution?.logo_url)])
  const doc = generateVoucherPdf(voucher, institution)
  const url = doc.output('bloburl')
  window.open(url, '_blank', 'noopener,noreferrer')
}

export async function downloadVoucherPdf(
  voucher: VoucherDetail,
  institution?: PdfInstitution | null,
) {
  await Promise.all([loadPrintLogo(), loadColorPrintLogo(), loadInstitutionPrintLogo(institution?.logo_url)])
  generateVoucherPdf(voucher, institution).save(
    `${voucher.voucher_no.replace(/[^A-Za-z0-9._-]/g, '-')}.pdf`,
  )
}

export function generateVoucherListPdf(
  rows: Voucher[],
  institution: PdfInstitution | null | undefined,
  filters: Record<string, string | number | undefined>,
  totals: { count: number; amount: number },
): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const filterText = Object.entries(filters)
    .filter(([key, value]) => value !== undefined && value !== '' && !['page', 'page_size', 'sort_by', 'sort_dir'].includes(key))
    .map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value}`)
    .join('   |   ')
  const y = drawHeader(
    doc,
    institution,
    'VOUCHER REGISTER',
    filterText || `All vouchers  •  ${totals.count} records  •  ${money(totals.amount)}`,
  )
  drawStandardWatermark(doc)
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    head: [[
      'S.No', 'Voucher No', 'Date', 'Type', 'Payee Type', 'Payment To', 'Head of Account',
      'Account', 'Mode', 'Amount (Rs.)', 'Created By', 'Status',
    ]],
    body: rows.map((row, index) => [
      index + 1,
      row.voucher_no,
      shortDate(row.voucher_date),
      row.voucher_type.replaceAll('_', ' '),
      row.payee_type_name || '—',
      row.party_name || '—',
      row.head_name || '—',
      row.account_name || '—',
      MODE_LABEL[row.payment_mode] || row.payment_mode,
      money(row.total_debit),
      row.created_by_name || row.created_by || '—',
      row.status.replaceAll('_', ' '),
    ]),
    styles: { fontSize: 7, cellPadding: 1.6, textColor: NAVY, overflow: 'linebreak' },
    headStyles: { fillColor: [220, 233, 247], textColor: NAVY, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 252, 255] },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      8: { halign: 'right' },
    },
    theme: 'grid',
    tableLineColor: BORDER,
    tableLineWidth: 0.1,
  })
  drawFooter(doc)
  return doc
}
