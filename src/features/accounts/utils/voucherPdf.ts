/** Printable A4 vouchers and voucher-list exports (client-side jsPDF). */
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { InstitutionIdentity } from '@hooks/useMeContext'
import type { Voucher, VoucherDetail } from '../types'

const BLUE: [number, number, number] = [21, 101, 192]
const NAVY: [number, number, number] = [22, 48, 84]
const GREY: [number, number, number] = [100, 116, 139]
const LIGHT: [number, number, number] = [241, 245, 249]
const BORDER: [number, number, number] = [203, 213, 225]

const TYPE_LABEL: Record<string, string> = {
  PAYMENT: 'PAYMENT VOUCHER',
  RECEIPT: 'RECEIPT VOUCHER',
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

export interface PdfInstitution {
  name?: string | null
  display_name?: string | null
  code?: string | null
  address?: InstitutionIdentity['address'] | null
  contact?: InstitutionIdentity['contact'] | null
}

const money = (value: number): string =>
  `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0)}`

const shortDate = (value: string | null | undefined): string => {
  if (!value) return '—'
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
]
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function belowHundred(value: number): string {
  if (value < 20) return ONES[value]
  return `${TENS[Math.floor(value / 10)]}${value % 10 ? ` ${ONES[value % 10]}` : ''}`
}

function belowThousand(value: number): string {
  const hundred = Math.floor(value / 100)
  const rest = value % 100
  return [
    hundred ? `${ONES[hundred]} Hundred` : '',
    rest ? belowHundred(rest) : '',
  ].filter(Boolean).join(' ')
}

export function amountInWords(amount: number): string {
  const safe = Math.abs(Number(amount) || 0)
  const rupees = Math.floor(safe)
  const paise = Math.round((safe - rupees) * 100)
  if (rupees === 0 && paise === 0) return 'Rupees Zero Only'

  const parts: string[] = []
  let remaining = rupees
  const crore = Math.floor(remaining / 10000000)
  remaining %= 10000000
  const lakh = Math.floor(remaining / 100000)
  remaining %= 100000
  const thousand = Math.floor(remaining / 1000)
  remaining %= 1000
  if (crore) parts.push(`${belowThousand(crore)} Crore`)
  if (lakh) parts.push(`${belowThousand(lakh)} Lakh`)
  if (thousand) parts.push(`${belowThousand(thousand)} Thousand`)
  if (remaining) parts.push(belowThousand(remaining))
  const rupeeText = parts.length ? parts.join(' ') : 'Zero'
  const paiseText = paise ? ` and ${belowHundred(paise)} Paise` : ''
  return `Rupees ${rupeeText}${paiseText} Only`
}

function institutionLines(institution?: PdfInstitution | null): string[] {
  const name = institution?.display_name || institution?.name || 'IntelliAttend'
  const address = institution?.address
  const addressLine = address
    ? [address.line1, address.line2, address.city, address.state, address.postal_code]
        .filter(Boolean)
        .join(', ')
    : ''
  const contact = institution?.contact
  const contactLine = contact
    ? [contact.phone, contact.email].filter(Boolean).join('  •  ')
    : ''
  return [name, addressLine, contactLine].filter(Boolean)
}

function drawHeader(
  doc: jsPDF,
  institution: PdfInstitution | null | undefined,
  title: string,
  subtitle?: string,
): number {
  const width = doc.internal.pageSize.getWidth()
  const lines = institutionLines(institution)
  doc.setFillColor(...BLUE)
  doc.rect(0, 0, width, 24, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(lines[0] || 'IntelliAttend', 14, 11)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  if (lines[1]) doc.text(lines[1], 14, 16.5)
  if (lines[2]) doc.text(lines[2], 14, 20.5)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(title, width - 14, 11, { align: 'right' })
  if (subtitle) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(subtitle, width - 14, 16.5, { align: 'right' })
  }
  return 31
}

function drawFooter(doc: jsPDF) {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  doc.setDrawColor(...BORDER)
  doc.setLineWidth(0.2)
  doc.line(14, height - 12, width - 14, height - 12)
  doc.setTextColor(...GREY)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.text('IntelliAttend Accounts — system generated voucher', 14, height - 8)
  doc.text(
    `Generated ${new Date().toLocaleString('en-IN')}`,
    width - 14,
    height - 8,
    { align: 'right' },
  )
}

function field(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  y: number,
  width: number,
  options: { bold?: boolean } = {},
) {
  doc.setTextColor(...GREY)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text(label.toUpperCase(), x, y)
  doc.setTextColor(...NAVY)
  doc.setFont('helvetica', options.bold ? 'bold' : 'normal')
  doc.setFontSize(options.bold ? 11 : 9.5)
  const lines = doc.splitTextToSize(value || '—', width)
  doc.text(lines, x, y + 4.5)
  return 4.5 + lines.length * 4.2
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
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const width = doc.internal.pageSize.getWidth()
  const business = dueBusinessLine(voucher)
  let y = drawHeader(
    doc,
    institution,
    TYPE_LABEL[voucher.voucher_type] || 'VOUCHER',
    `No. ${voucher.voucher_no}  •  ${shortDate(voucher.voucher_date)}`,
  )

  doc.setFillColor(...LIGHT)
  doc.setDrawColor(...BORDER)
  doc.roundedRect(14, y, width - 28, 24, 2, 2, 'FD')
  doc.setTextColor(...NAVY)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(money(voucher.total_debit), 18, y + 10)
  doc.setFontSize(7.5)
  doc.setTextColor(...GREY)
  doc.text(amountInWords(voucher.total_debit), 18, y + 16)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...NAVY)
  doc.text(
    `Status: ${voucher.status.replaceAll('_', ' ')}`,
    width - 18,
    y + 10,
    { align: 'right' },
  )
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...GREY)
  doc.text(
    `Mode: ${MODE_LABEL[voucher.payment_mode] || voucher.payment_mode}`,
    width - 18,
    y + 16,
    { align: 'right' },
  )
  y += 31

  const half = (width - 28) / 2 - 4
  const leftX = 14
  const rightX = 14 + half + 8
  let rowY = y
  rowY += field(doc, 'Payment To', voucher.party_name || '—', leftX, rowY, half, { bold: true })
  rowY += 2
  rowY += field(doc, 'Head of Account', business?.head_name || '—', leftX, rowY, half)
  rowY += 2
  rowY += field(doc, 'Ledger Account', business?.account_name || '—', leftX, rowY, half)
  let rightY = y
  rightY += field(doc, 'Voucher Date', shortDate(voucher.voucher_date), rightX, rightY, half)
  rightY += 2
  rightY += field(
    doc,
    'Reference',
    voucher.reference_no || '—',
    rightX,
    rightY,
    half,
  )
  rightY += 2
  rightY += field(
    doc,
    'Created By',
    voucher.created_by_name || voucher.created_by || '—',
    rightX,
    rightY,
    half,
  )
  y = Math.max(rowY, rightY) + 3

  doc.setDrawColor(...BORDER)
  doc.line(14, y, width - 14, y)
  y += 6

  doc.setTextColor(...GREY)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text('NARRATION', 14, y)
  doc.setTextColor(...NAVY)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  const narration = doc.splitTextToSize(voucher.description || '—', width - 28)
  doc.text(narration, 14, y + 5)
  y += 7 + narration.length * 4.2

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
    styles: { fontSize: 8, cellPadding: 2.2, textColor: NAVY },
    headStyles: { fillColor: BLUE, textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: LIGHT, textColor: NAVY, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 252, 255] },
    theme: 'grid',
    tableLineColor: BORDER,
    tableLineWidth: 0.15,
  })

  const afterTable = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 12
  const signatureTop = Math.min(afterTable, doc.internal.pageSize.getHeight() - 42)
  const signatureWidth = (width - 28) / 3
  ;['Prepared By', 'Verified By', 'Authorised Signatory'].forEach((label, index) => {
    const x = 14 + signatureWidth * index
    doc.setDrawColor(...BORDER)
    doc.line(x + 4, signatureTop + 12, x + signatureWidth - 8, signatureTop + 12)
    doc.setTextColor(...GREY)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.text(label, x + 4, signatureTop + 17)
  })

  drawFooter(doc)
  return doc
}

export function openVoucherPdf(voucher: VoucherDetail, institution?: PdfInstitution | null) {
  const doc = generateVoucherPdf(voucher, institution)
  const url = doc.output('bloburl')
  window.open(url, '_blank', 'noopener,noreferrer')
}

export function downloadVoucherPdf(
  voucher: VoucherDetail,
  institution?: PdfInstitution | null,
) {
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
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    head: [[
      'S.No', 'Voucher No', 'Date', 'Type', 'Payment To', 'Head of Account',
      'Account', 'Mode', 'Amount (Rs.)', 'Created By', 'Status',
    ]],
    body: rows.map((row, index) => [
      index + 1,
      row.voucher_no,
      shortDate(row.voucher_date),
      row.voucher_type.replaceAll('_', ' '),
      row.party_name || '—',
      row.head_name || '—',
      row.account_name || '—',
      MODE_LABEL[row.payment_mode] || row.payment_mode,
      money(row.total_debit),
      row.created_by_name || row.created_by || '—',
      row.status.replaceAll('_', ' '),
    ]),
    styles: { fontSize: 7, cellPadding: 1.6, textColor: NAVY, overflow: 'linebreak' },
    headStyles: { fillColor: BLUE, textColor: [255, 255, 255], fontStyle: 'bold' },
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
