/** Dedicated Receipts register export — selected columns, Excel & PDF, orientation. */
import ExcelJS from 'exceljs'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

export interface ReceiptColumn {
  key: string
  label: string
  default?: boolean
}

export const RECEIPT_COLUMNS: ReceiptColumn[] = [
  { key: 'number', label: 'Receipt No', default: true },
  { key: 'date', label: 'Date', default: true },
  { key: 'admission_no', label: 'Admission No', default: true },
  { key: 'student_name', label: 'Student Name', default: true },
  { key: 'class_level', label: 'Class / Course', default: true },
  { key: 'section', label: 'Section' },
  { key: 'department', label: 'Department', default: true },
  { key: 'fee_type', label: 'Fee Type' },
  { key: 'fee_head', label: 'Fee Head / Term', default: true },
  { key: 'academic_year', label: 'Academic Batch' },
  { key: 'mode', label: 'Mode', default: true },
  { key: 'account', label: 'Account', default: true },
  { key: 'received_from', label: 'Received From', default: true },
  { key: 'paid_by', label: 'Guardian' },
  { key: 'cashier', label: 'Cashier', default: true },
  { key: 'reference', label: 'Reference' },
  { key: 'amount', label: 'Amount (₹)', default: true },
  { key: 'remarks', label: 'Remarks' },
  { key: 'status', label: 'Status' },
]

export type ReceiptRow = Record<string, string | number>
export type Orientation = 'landscape' | 'portrait'

const TEAL = '0D9488'
const NAVY = '0F172A'
const HEAD_FILL = 'D9E8F5'

export async function exportReceiptsExcel(
  rows: ReceiptRow[],
  columns: ReceiptColumn[],
  meta: { subtitle?: string; orientation: Orientation; title?: string; filename?: string },
) {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'IntelliAttend Fees'
  wb.created = new Date()
  const ws = wb.addWorksheet('Receipts', {
    views: [{ state: 'frozen', ySplit: 6 }],
    pageSetup: { orientation: meta.orientation, paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })

  ws.mergeCells(1, 1, 1, columns.length)
  const title = ws.getCell(1, 1)
  title.value = `Sri Shantiniketan CBSE School — ${meta.title || 'Receipts Register'}`
  title.font = { bold: true, size: 14, color: { argb: `FF${TEAL}` } }
  ws.mergeCells(2, 1, 2, columns.length)
  const sub = ws.getCell(2, 1)
  sub.value = `${meta.subtitle || 'All receipts'}  ·  Generated ${new Date().toLocaleString('en-IN')}`
  sub.font = { size: 9, color: { argb: `FF${NAVY}` } }
  ws.addRow([])
  const header = ws.addRow(columns.map((c) => c.label))
  header.height = 24
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: `FF${NAVY}` } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${HEAD_FILL}` } }
    cell.border = { bottom: { style: 'thin', color: { argb: `FF${TEAL}` } } }
    cell.alignment = { vertical: 'middle', wrapText: true }
  })

  rows.forEach((r) => {
    const line = ws.addRow(columns.map((c) => r[c.key] ?? ''))
    line.eachCell((cell, colNumber) => {
      const key = columns[colNumber - 1]?.key
      cell.font = { size: 10 }
      cell.border = { bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } } }
      if (key === 'amount') {
        cell.numFmt = '#,##0.00'
        cell.alignment = { horizontal: 'right' }
      }
    })
  })

  const total = ws.addRow(columns.map((c) => (c.key === 'amount' ? rows.reduce((s, r) => s + Number(r.amount || 0), 0) : c.key === 'number' ? `TOTAL (${rows.length})` : '')))
  total.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: `FF${NAVY}` } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
    if (columns[cell.col - 1]?.key === 'amount') cell.numFmt = '#,##0.00'
  })

  columns.forEach((c, i) => {
    let width = Math.max(12, c.label.length + 3)
    if (c.key === 'student_name' || c.key === 'fee_head' || c.key === 'account') width = 26
    if (c.key === 'remarks') width = 30
    ws.getColumn(i + 1).width = width
  })

  const buf = await wb.xlsx.writeBuffer()
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${meta.filename || 'receipts'}-${new Date().toISOString().slice(0, 10)}.xlsx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportReceiptsPdf(
  rows: ReceiptRow[],
  columns: ReceiptColumn[],
  meta: { subtitle?: string; orientation: Orientation; title?: string; filename?: string },
) {
  const doc = new jsPDF({ orientation: meta.orientation, unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(13, 148, 136)
  doc.text('Sri Shantiniketan CBSE School', 14, 16)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(71, 85, 105)
  doc.text(`${meta.title || 'Receipts Register'}  ·  ${meta.subtitle || 'All receipts'}  ·  ${new Date().toLocaleString('en-IN')}`, 14, 22)

  autoTable(doc, {
    startY: 27,
    margin: { left: 14, right: 14 },
    head: [columns.map((c) => c.label)],
    body: rows.map((r) => columns.map((c) => String(r[c.key] ?? ''))),
    foot: [[
      ...columns.map((c) => c.key === 'amount'
        ? rows.reduce((s, r) => s + Number(r.amount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })
        : c.key === 'number' ? `TOTAL (${rows.length})` : ''),
    ]],
    styles: { fontSize: 7.5, cellPadding: 2.2, textColor: NAVY },
    headStyles: { fillColor: [217, 232, 245], textColor: NAVY, fontStyle: 'bold' },
    footStyles: { fillColor: [241, 245, 249], textColor: NAVY, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    theme: 'grid',
    tableLineColor: [203, 213, 225],
    tableLineWidth: 0.15,
    didDrawPage: () => {
      const y = doc.internal.pageSize.getHeight() - 8
      doc.setFontSize(8)
      doc.setTextColor(148, 163, 184)
      doc.text(`IntelliAttend — system generated ${(meta.title || 'Receipts Register').toLowerCase()}`, 14, y)
      doc.text(`Page ${doc.getNumberOfPages()}`, pageWidth - 14, y, { align: 'right' })
    },
  })
  doc.save(`${meta.filename || 'receipts'}-${new Date().toISOString().slice(0, 10)}.pdf`)
}
