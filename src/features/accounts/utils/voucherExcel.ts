/** Voucher register Excel export (ExcelJS, browser download). */
import ExcelJS from 'exceljs'
import type { Voucher } from '../types'

const BLUE = '1565C0'
const LIGHT = 'F1F5F9'
const BORDER = 'CBD5E1'

const shortDate = (value: string | null | undefined): string =>
  value ? value.slice(0, 10) : ''

export async function exportVouchersExcel(
  rows: Voucher[],
  filters: Record<string, string | number | undefined>,
) {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'IntelliAttend Accounts'
  workbook.created = new Date()
  const sheet = workbook.addWorksheet('Vouchers', {
    views: [{ state: 'frozen', ySplit: 3 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1 },
  })

  const filterText = Object.entries(filters)
    .filter(
      ([key, value]) =>
        value !== undefined &&
        value !== '' &&
        !['page', 'page_size', 'sort_by', 'sort_dir'].includes(key),
    )
    .map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value}`)
    .join('   |   ')

  sheet.mergeCells('A1:K1')
  sheet.getCell('A1').value = 'VOUCHER REGISTER'
  sheet.getCell('A1').font = { bold: true, size: 15, color: { argb: 'FFFFFFFF' } }
  sheet.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE } }
  sheet.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left' }
  sheet.getRow(1).height = 28

  sheet.mergeCells('A2:K2')
  sheet.getCell('A2').value = filterText || `All vouchers — ${rows.length} records`
  sheet.getCell('A2').font = { size: 9, color: { argb: 'FF475569' } }
  sheet.getCell('A2').alignment = { vertical: 'middle' }
  sheet.getRow(2).height = 18

  const headers = [
    'S.No', 'Voucher No', 'Date', 'Type', 'Payment To', 'Head of Account',
    'Account', 'Mode', 'Amount (INR)', 'Created By', 'Status',
  ]
  const headerRow = sheet.addRow(headers)
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 9, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = { bottom: { style: 'thin', color: { argb: BORDER } } }
  })
  headerRow.height = 24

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
      row.total_debit,
      row.created_by_name || row.created_by || '',
      row.status.replaceAll('_', ' '),
    ]
    const excelRow = sheet.addRow(values)
    excelRow.height = 18
    excelRow.eachCell((cell, colNumber) => {
      cell.font = { size: 9 }
      cell.alignment = { vertical: 'middle', wrapText: colNumber === 5 || colNumber === 6 }
      if (index % 2 === 0) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT } }
      }
      cell.border = { bottom: { style: 'hair', color: { argb: BORDER } } }
      if (colNumber === 9) {
        cell.numFmt = '#,##0.00'
        cell.alignment = { vertical: 'middle', horizontal: 'right' }
      }
      if (colNumber === 1) cell.alignment = { vertical: 'middle', horizontal: 'center' }
    })
  })

  const totalRow = sheet.addRow(['', '', '', '', '', '', '', 'Total', rows.reduce((sum, row) => sum + row.total_debit, 0), '', ''])
  totalRow.eachCell((cell, colNumber) => {
    cell.font = { bold: true, size: 9 }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } }
    if (colNumber === 9) {
      cell.numFmt = '#,##0.00'
      cell.alignment = { horizontal: 'right' }
    }
  })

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
