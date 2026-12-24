/** Receipts & Payments two-panel report — Excel and PDF, attendance-report polish. */
import ExcelJS from 'exceljs'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

export interface ReportLine {
  particular: string
  amount: number
  detail?: string
}
export interface ReportTxn {
  date: string
  source: string
  kind: 'RECEIPT' | 'PAYMENT'
  particular: string
  party: string
  collected_by: string
  mode: string
  account: string
  amount: number
}
export interface ReportData {
  fromDate: string
  toDate: string
  receipts: ReportLine[]
  payments: ReportLine[]
  totalIncome: number
  totalExpense: number
  netBalance: number
  cashInHand: number
  cashAtBank: number
  transactions: ReportTxn[]
}

const inr = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const SCHOOL = 'SRI SHANTINIKETAN CBSE SCHOOL'
const SCHOOL_ADDR = 'Kanthi Nagar, Nandyal, Andhra Pradesh 518502'
const TITLE = 'RECEIPTS & PAYMENTS'
const NAVY = '0F172A'
const TEAL = '0D9488'
const GREEN = '10B981'
const GREEN_BG = 'D1FAE5'
const RED = 'EF4444'
const RED_BG = 'FEE2E2'
const LINE_BORDER = 'CBD5E1'

export async function exportReceiptsPaymentsExcel(data: ReportData, orientation: 'portrait' | 'landscape') {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'IntelliAttend Accounts'
  wb.created = new Date()
  const ws = wb.addWorksheet('Receipts & Payments', {
    pageSetup: { orientation, paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  for (let c = 1; c <= 8; c++) ws.getColumn(c).width = [38, 18, 3, 38, 18, 3, 18, 18][c - 1]

  ws.mergeCells('A1:H1')
  const title = ws.getCell('A1')
  title.value = SCHOOL
  title.font = { bold: true, size: 15, color: { argb: `FF${NAVY}` } }
  title.alignment = { horizontal: 'center' }
  ws.mergeCells('A2:H2')
  const addr = ws.getCell('A2')
  addr.value = `${SCHOOL_ADDR}\n${TITLE}`
  addr.font = { size: 10, color: { argb: `FF${TEAL}` }, bold: true }
  addr.alignment = { horizontal: 'center', wrapText: true }
  ws.getRow(2).height = 34

  ws.getCell('A4').value = `From Date: ${data.fromDate || 'Beginning'}`
  ws.getCell('D4').value = `To Date: ${data.toDate || 'Today'}`
  ws.getRow(4).eachCell((cell) => { cell.font = { bold: true, size: 10, color: { argb: `FF${NAVY}` } } })

  const headerRow = ws.addRow(['Receipt Particulars (Income)', 'Amount (₹)', '', 'Payment Particulars (Expense)', 'Amount (₹)', '', 'Summary', 'Amount (₹)'])
  headerRow.height = 24
  headerRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${GREEN_BG}` } }
  headerRow.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${GREEN_BG}` } }
  headerRow.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${RED_BG}` } }
  headerRow.getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${RED_BG}` } }
  headerRow.getCell(7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFCCFBF1' } }
  headerRow.getCell(8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFCCFBF1' } }
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: `FF${NAVY}` } }
    cell.border = { bottom: { style: 'medium', color: { argb: `FF${TEAL}` } } }
  })

  const maxRows = Math.max(data.receipts.length, data.payments.length, 5)
  const summary: Array<[string, number, string]> = [
    ['Total Incomes', data.totalIncome, GREEN],
    ['Total Expenses', data.totalExpense, RED],
    ['Net Balance', data.netBalance, data.netBalance >= 0 ? GREEN : RED],
    ['Cash in Hand', data.cashInHand, NAVY],
    ['Cash at Bank', data.cashAtBank, NAVY],
  ]
  for (let i = 0; i < maxRows; i++) {
    const r = ws.addRow([])
    const left = data.receipts[i]
    const right = data.payments[i]
    const sum = summary[i]
    if (left) {
      r.getCell(1).value = left.particular
      r.getCell(2).value = left.amount
      r.getCell(2).numFmt = '#,##0.00'
    }
    if (right) {
      r.getCell(4).value = right.particular
      r.getCell(5).value = right.amount
      r.getCell(5).numFmt = '#,##0.00'
    }
    if (sum) {
      r.getCell(7).value = sum[0]
      r.getCell(8).value = sum[1]
      r.getCell(8).numFmt = '#,##0.00'
      r.getCell(7).font = { bold: true, color: { argb: `FF${sum[2]}` } }
      r.getCell(8).font = { bold: true, color: { argb: `FF${sum[2]}` } }
    }
    ;[1, 2, 4, 5, 7, 8].forEach((col) => {
      r.getCell(col).border = { bottom: { style: 'hair', color: { argb: `FF${LINE_BORDER}` } } }
    })
  }

  const totals = ws.addRow(['Total Incomes', data.totalIncome, '', 'Total Expenses', data.totalExpense, '', '', ''])
  totals.eachCell((cell, col) => {
    cell.font = { bold: true, color: { argb: col <= 2 ? `FF${GREEN}` : `FF${RED}` } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: col <= 2 ? `FF${GREEN_BG}` : `FF${RED_BG}` } }
    if (col === 2 || col === 5) cell.numFmt = '#,##0.00'
  })

  if (data.transactions.length) {
    ws.addRow([])
    const tHead = ws.addRow(['Date', 'Source', 'Particulars', 'Received From / Paid To', 'Collected By', 'Mode', 'Account', 'Amount (₹)'])
    tHead.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: `FF${NAVY}` } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E8F5' } }
    })
    data.transactions.forEach((t) => {
      const row = ws.addRow([t.date, t.kind, t.particular, t.party, t.collected_by, t.mode, t.account, t.amount])
      row.getCell(8).numFmt = '#,##0.00'
      row.getCell(8).font = { bold: true, color: { argb: t.kind === 'RECEIPT' ? `FF${GREEN}` : `FF${RED}` } }
    })
  }

  const buf = await wb.xlsx.writeBuffer()
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `receipts-payments-${data.toDate || new Date().toISOString().slice(0, 10)}.xlsx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportReceiptsPaymentsPdf(data: ReportData, orientation: 'portrait' | 'landscape') {
  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' })
  const w = doc.internal.pageSize.getWidth()
  doc.setFillColor(13, 148, 136)
  doc.rect(0, 0, w, 4, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(15, 23, 42)
  doc.text(SCHOOL, w / 2, 16, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(71, 85, 105)
  doc.text(SCHOOL_ADDR, w / 2, 21, { align: 'center' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(13, 148, 136)
  doc.text(TITLE, w / 2, 28, { align: 'center' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(15, 23, 42)
  doc.text(`From Date: ${data.fromDate || 'Beginning'}`, 14, 35)
  doc.text(`To Date: ${data.toDate || 'Today'}`, w - 14, 35, { align: 'right' })

  // Two side-by-side boxes (Receipts green / Payments red) + summary column
  const left = data.receipts.map((l) => [l.particular, inr(l.amount)])
  const right = data.payments.map((l) => [l.particular, inr(l.amount)])
  const summary: string[][] = [
    ['Total Incomes', inr(data.totalIncome)],
    ['Total Expenses', inr(data.totalExpense)],
    ['Net Balance', inr(data.netBalance)],
    ['Cash in Hand', inr(data.cashInHand)],
    ['Cash at Bank', inr(data.cashAtBank)],
  ]
  const pad = 14
  const gap = 5
  const colW = (w - pad * 2 - gap * 2) / 3
  const head = ['Particulars', 'Amount (₹)']

  autoTable(doc, {
    startY: 40,
    margin: { left: pad, right: pad },
    head: [head, head, ['Summary', 'Amount (₹)']],
    body: Array.from({ length: Math.max(left.length, right.length, summary.length) }, (_, i) => [
      ...(left[i] || ['', '']),
      ...(right[i] || ['', '']),
      ...(summary[i] || ['', '']),
    ]),
    styles: { fontSize: 8, cellPadding: 2.2, textColor: [15, 23, 42], lineColor: [203, 213, 225], lineWidth: 0.15 },
    headStyles: { fillColor: [209, 250, 229], textColor: [6, 95, 70], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: colW }, 1: { cellWidth: colW / 2, halign: 'right' },
      2: { cellWidth: colW }, 3: { cellWidth: colW / 2, halign: 'right' },
      4: { cellWidth: colW }, 5: { cellWidth: colW / 2, halign: 'right' },
    },
    didParseCell: (hook) => {
      const c = hook.cell
      const idx = c.column?.index
      if (c.section === 'head' && (idx === 2 || idx === 3)) {
        c.styles.fillColor = [254, 226, 226]
        c.styles.textColor = [153, 27, 27]
      }
      if (c.section === 'head' && (idx === 4 || idx === 5)) {
        c.styles.fillColor = [204, 251, 241]
        c.styles.textColor = [15, 118, 110]
      }
    },
  })

  let y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 80
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.setTextColor(16, 185, 129)
  doc.text(`Total Incomes: ${inr(data.totalIncome)}`, pad, y + 8)
  doc.setTextColor(239, 68, 68)
  doc.text(`Total Expenses: ${inr(data.totalExpense)}`, pad + 68, y + 8)
  doc.setTextColor(data.netBalance >= 0 ? 16 : 239, data.netBalance >= 0 ? 185 : 68, data.netBalance >= 0 ? 129 : 68)
  doc.text(`Net: ${inr(data.netBalance)}`, pad + 142, y + 8)

  if (data.transactions.length) {
    autoTable(doc, {
      startY: y + 14,
      margin: { left: pad, right: pad },
      head: [['Date', 'Type', 'Particulars', 'Received From / Paid To', 'Collected By', 'Mode', 'Account', 'Amount (₹)']],
      body: data.transactions.map((t) => [t.date, t.kind, t.particular, t.party, t.collected_by, t.mode, t.account, inr(t.amount)]),
      styles: { fontSize: 7, cellPadding: 1.8, textColor: [15, 23, 42], lineColor: [226, 232, 240], lineWidth: 0.1 },
      headStyles: { fillColor: [217, 232, 245], textColor: [15, 23, 42], fontStyle: 'bold' },
      didParseCell: (hook) => {
        if (hook.cell.section === 'body' && hook.cell.column?.index === 7) {
          hook.cell.styles.fontStyle = 'bold'
          hook.cell.styles.textColor = hook.row.data?.[1] === 'RECEIPT' ? [16, 185, 129] : [239, 68, 68]
        }
      },
    })
  }

  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setFontSize(7.5)
    doc.setTextColor(148, 163, 184)
    doc.text(`IntelliAttend — system generated ${TITLE.toLowerCase()}`, pad, doc.internal.pageSize.getHeight() - 8)
    doc.text(`Page ${p} / ${pages}`, w - pad, doc.internal.pageSize.getHeight() - 8, { align: 'right' })
  }
  doc.save(`receipts-payments-${data.toDate || new Date().toISOString().slice(0, 10)}.pdf`)
}
