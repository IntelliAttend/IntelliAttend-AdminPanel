/** Voucher register Excel export (ExcelJS, browser download).
 *
 * Branded layout mirrors the Ledger Report reference (and the backend
 * accounts Excel exports): institution letterhead left, report title /
 * period / generated right, navy rule, light-blue summary boxes,
 * light-blue table header, totals row and "Powered by IntelliAttend"
 * footer. All values come from the live rows/filters passed in.
 */
import ExcelJS from 'exceljs'
import type { Voucher } from '../types'

const NAVY = '163054'
const TEAL = '0F766E'
const LIME = '84CC16'
const BOX_FILL = 'DCE9F7'
const BOX_BORDER = '7FA8D9'
const HEAD_FILL = 'D9E8F5'
const HEAD_BORDER = 'A9C3DE'
const BORDER = 'D9E1EA'

const shortDate = (value: string | null | undefined): string =>
  value ? value.slice(0, 10) : ''

const inr = (value: number): string => `Rs. ${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export interface VoucherExcelMeta {
  institutionName?: string
  generatedBy?: string
}

export async function exportVouchersExcel(
  rows: Voucher[],
  filters: Record<string, string | number | undefined>,
  meta: VoucherExcelMeta = {},
) {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'IntelliAttend Accounts'
  workbook.created = new Date()
  const sheet = workbook.addWorksheet('Vouchers', {
    views: [{ state: 'frozen', ySplit: 9 }],
    pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  const NCOLS = 11

  const filterText = Object.entries(filters)
    .filter(
      ([key, value]) =>
        value !== undefined &&
        value !== '' &&
        !['page', 'page_size', 'sort_by', 'sort_dir'].includes(key),
    )
    .map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value}`)
    .join('   •   ')

  const generatedAt = new Date().toLocaleString('en-IN')
  const inst = meta.institutionName || 'IntelliAttend'
  const totalAmount = rows.reduce((sum, row) => sum + Number(row.total_debit || 0), 0)
  const period = `${filters.date_from || 'Beginning'} to ${filters.date_to || 'Today'}`

  const fill = (fgColor: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: `FF${fgColor}` } })
  const thinAll = (color: string) => ({
    top: { style: 'thin' as const, color: { argb: `FF${color}` } },
    bottom: { style: 'thin' as const, color: { argb: `FF${color}` } },
    left: { style: 'thin' as const, color: { argb: `FF${color}` } },
    right: { style: 'thin' as const, color: { argb: `FF${color}` } },
  })

  // ── Letterhead (rows 1-3): institution left, title/period/generated right ──
  sheet.mergeCells(1, 3, 1, 5)
  const instCell = sheet.getCell(1, 3)
  instCell.value = inst.toUpperCase()
  instCell.font = { bold: true, size: 16, color: { argb: `FF${NAVY}` } }
  instCell.alignment = { horizontal: 'left', vertical: 'middle' }
  sheet.mergeCells(1, 6, 1, NCOLS)
  const titleCell = sheet.getCell(1, 6)
  titleCell.value = 'VOUCHER REGISTER'
  titleCell.font = { bold: true, size: 16, color: { argb: `FF${NAVY}` } }
  titleCell.alignment = { horizontal: 'right', vertical: 'middle' }
  sheet.getRow(1).height = 30

  sheet.mergeCells(2, 3, 2, 5)
  const scopeCell = sheet.getCell(2, 3)
  scopeCell.value = `${inst}${filterText ? ` • ${filterText}` : ' • All vouchers'}`
  scopeCell.font = { size: 9, color: { argb: 'FF64748B' } }
  scopeCell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true }
  sheet.mergeCells(2, 6, 2, NCOLS)
  const periodCell = sheet.getCell(2, 6)
  periodCell.value = period
  periodCell.font = { size: 9, color: { argb: 'FF64748B' } }
  periodCell.alignment = { horizontal: 'right', vertical: 'middle' }
  sheet.getRow(2).height = 16

  sheet.mergeCells(3, 6, 3, NCOLS)
  const genCell = sheet.getCell(3, 6)
  genCell.value = `Generated: ${generatedAt}${meta.generatedBy ? ` by ${meta.generatedBy}` : ''}`
  genCell.font = { size: 8, color: { argb: 'FF64748B' } }
  genCell.alignment = { horizontal: 'right', vertical: 'middle' }
  sheet.getRow(3).height = 16

  // Navy rule (row 4) + spacer (row 5)
  for (let col = 1; col <= NCOLS; col += 1) sheet.getCell(4, col).fill = fill(NAVY)
  sheet.getRow(4).height = 4
  sheet.getRow(5).height = 6

  // ── Summary boxes (rows 6-7), spans mirror the backend helper ──
  const boxes: Array<[string, string]> = [
    ['RECORDS', String(rows.length)],
    ['TOTAL AMOUNT', inr(totalAmount)],
  ]
  const spans: Array<[number, number]> = [[1, 6], [7, 11]]
  boxes.forEach(([label, value], index) => {
    const [from, to] = spans[index]
    sheet.mergeCells(6, from, 6, to)
    const labelCell = sheet.getCell(6, from)
    labelCell.value = label
    sheet.mergeCells(7, from, 7, to)
    const valueCell = sheet.getCell(7, from)
    valueCell.value = value
    for (let col = from; col <= to; col += 1) {
      for (const r of [6, 7]) {
        const c = sheet.getCell(r, col)
        c.fill = fill(BOX_FILL)
        c.border = thinAll(BOX_BORDER)
      }
    }
    labelCell.font = { bold: true, size: 8, color: { argb: `FF${NAVY}` } }
    labelCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 }
    valueCell.font = { bold: true, size: 12, color: { argb: `FF${NAVY}` } }
    valueCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 }
  })
  sheet.getRow(6).height = 18
  sheet.getRow(7).height = 24
  sheet.getRow(8).height = 6

  // ── Table header (row 9) ──
  const headers = [
    'S.No', 'Voucher No', 'Date', 'Type', 'Payment To', 'Head of Account',
    'Account', 'Mode', 'Amount (INR)', 'Created By', 'Status',
  ]
  const headerRow = sheet.getRow(9)
  headers.forEach((header, index) => {
    const cell = headerRow.getCell(index + 1)
    cell.value = header
    cell.font = { bold: true, size: 9, color: { argb: `FF${NAVY}` } }
    cell.fill = fill(HEAD_FILL)
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = thinAll(HEAD_BORDER)
  })
  headerRow.height = 28

  rows.forEach((row, index) => {
    const values = [
      index + 1,
      row.voucher_no,
      shortDate(row.voucher_date),
      row.voucher_type.replaceAll('_', ' '),
      row.party_name || '',
      row.head_name || '',
      row.account_name || '',
      row.payment_mode.replaceAll('_', ' '),
      Number(row.total_debit || 0),
      row.created_by_name || row.created_by || '',
      row.status.replaceAll('_', ' '),
    ]
    const excelRow = sheet.addRow(values)
    excelRow.height = 18
    excelRow.eachCell((cell, colNumber) => {
      cell.font = { size: 9 }
      cell.alignment = { vertical: 'middle', wrapText: colNumber === 5 || colNumber === 6 }
      cell.border = thinAll(BORDER)
      if (colNumber === 2) {
        cell.font = { size: 9, bold: true, color: { argb: `FF${TEAL}` } }
      }
      if (colNumber === 9) {
        cell.numFmt = '#,##0.00'
        cell.alignment = { vertical: 'middle', horizontal: 'right' }
      }
      if (colNumber === 1) cell.alignment = { vertical: 'middle', horizontal: 'center' }
    })
  })

  // ── Totals row ──
  const totalRow = sheet.addRow([`TOTAL (${rows.length} vouchers)`, '', '', '', '', '', '', '', totalAmount, '', ''])
  totalRow.eachCell((cell, colNumber) => {
    cell.font = { bold: true, size: 9, color: { argb: `FF${NAVY}` } }
    cell.fill = fill(BOX_FILL)
    cell.border = thinAll(HEAD_BORDER)
    if (colNumber === 9) {
      cell.numFmt = '#,##0.00'
      cell.alignment = { horizontal: 'right', vertical: 'middle' }
    }
  })

  // ── Footer: navy rule, totals line, lime brand line ──
  const ruleRow = sheet.addRow([])
  for (let col = 1; col <= NCOLS; col += 1) ruleRow.getCell(col).fill = fill(NAVY)
  ruleRow.height = 3
  const footerRow = sheet.addRow([])
  sheet.mergeCells(footerRow.number, 1, footerRow.number, 5)
  const footerLeft = sheet.getCell(footerRow.number, 1)
  footerLeft.value = `Total Amount: ${inr(totalAmount)}`
  footerLeft.font = { bold: true, size: 10, color: { argb: `FF${NAVY}` } }
  footerLeft.alignment = { horizontal: 'left', vertical: 'middle' }
  sheet.mergeCells(footerRow.number, 6, footerRow.number, NCOLS)
  const footerRight = sheet.getCell(footerRow.number, 6)
  footerRight.value = `${rows.length} voucher(s)`
  footerRight.font = { bold: true, size: 10, color: { argb: `FF${NAVY}` } }
  footerRight.alignment = { horizontal: 'right', vertical: 'middle' }
  footerRow.height = 20
  const brandRow = sheet.addRow([])
  brandRow.height = 2
  for (let col = 1; col <= NCOLS; col += 1) {
    brandRow.getCell(col).border = { bottom: { style: 'thick', color: { argb: `FFFF${LIME}` } } }
  }
  const poweredRow = sheet.addRow([])
  sheet.mergeCells(poweredRow.number, 1, poweredRow.number, NCOLS)
  const powered = sheet.getCell(poweredRow.number, 1)
  powered.value = 'Powered by IntelliAttend'
  powered.font = { bold: true, italic: true, size: 11, color: { argb: `FF${TEAL}` } }
  powered.alignment = { horizontal: 'right', vertical: 'middle' }
  poweredRow.height = 18

  sheet.columns.forEach((column, index) => {
    const widths = [6, 14, 12, 14, 24, 24, 24, 15, 15, 20, 16]
    column.width = widths[index] ?? 14
  })

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `Vouchers_${new Date().toISOString().slice(0, 10)}.xlsx`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
