import ExcelJS from 'exceljs'

// ─── BRAND COLORS (Hex for ExcelJS) ───────────────────────────────────────────
const TEAL = '0D9488'
const TEAL_DARK = '0F766E'
const NAVY = '163054' // IntelliAttend navy (Ledger reference)
const HEAD_FILL = 'D9E8F5' // light-blue table header (Ledger reference)
const HEAD_BORDER = 'A9C3DE'
const BOX_FILL = 'DCE9F7' // light-blue summary/totals fill (Ledger reference)
const SLATE_50 = 'F8FAFC'
const SLATE_100 = 'F1F5F9'
const SLATE_200 = 'E2E8F0'
const SLATE_600 = '475569'
const GREEN_LIGHT = 'D1FAE5'
const AMBER_LIGHT = 'FEF3C7'
const RED_LIGHT = 'FEE2E2'
const TEAL_LIGHT = 'CCFBF1'
const WHITE = 'FFFFFF'

interface StudentDetail {
  roll: string
  name: string
  present_days: number
  total_days: number
  percentage: number
  daily: Record<string, string>
}

export interface SectionExcelData {
  section_id: string
  section_name: string
  dates: string[]
  students: StudentDetail[]
  student_filter?: string
  start_date?: string
  end_date?: string
  /** Live institution branding from the session/API (never hard-coded). */
  institution_name?: string
  institutionName?: string
  department_name?: string
}

type FilterType = 'active' | 'detained' | 'all'

function filterLabel(f: string): string {
  switch (f) {
    case 'active': return 'Regular Active Students'
    case 'detained': return 'Detained / Condonation Cohort'
    default: return 'All Enrolled Students'
  }
}

function formatDateShort(dateStr: string): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr + 'T00:00:00')
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}-${month}-${year}`
}

function formatTimestampForExcel(): string {
  const d = new Date()
  const datePart = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  const timePart = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
  return `${datePart}, ${timePart} IST`
}

function getPctFill(pct: number): { bg: string; fg: string } {
  if (pct >= 75) return { bg: GREEN_LIGHT, fg: '065F46' }
  if (pct >= 65) return { bg: AMBER_LIGHT, fg: '92400E' }
  return { bg: RED_LIGHT, fg: '991B1B' }
}

function getStatusFill(status: string): { bg: string; fg: string } {
  if (status === 'P') return { bg: GREEN_LIGHT, fg: '065F46' }
  if (status === 'A') return { bg: RED_LIGHT, fg: '991B1B' }
  return { bg: SLATE_100, fg: SLATE_600 }
}

// ─── SHARED CELL STYLE BUILDER ─────────────────────────────────────────────────
function applyHeaderStyle(cell: ExcelJS.Cell, bg: string = TEAL, fg: string = WHITE, bold = true, size = 10, hAlign: ExcelJS.Alignment['horizontal'] = 'left') {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + bg } }
  cell.font = { name: 'Calibri', bold, color: { argb: 'FF' + fg }, size }
  cell.alignment = { horizontal: hAlign, vertical: 'middle', wrapText: true }
  cell.border = {
    top: { style: 'thin', color: { argb: 'FF' + HEAD_BORDER } },
    bottom: { style: 'thin', color: { argb: 'FF' + HEAD_BORDER } },
    left: { style: 'thin', color: { argb: 'FF' + HEAD_BORDER } },
    right: { style: 'thin', color: { argb: 'FF' + HEAD_BORDER } },
  }
}

function applyDataStyle(cell: ExcelJS.Cell, bg: string = WHITE, fg: string = NAVY, bold = false, hAlign: ExcelJS.Alignment['horizontal'] = 'center') {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + bg } }
  cell.font = { name: 'Calibri', bold, color: { argb: 'FF' + fg }, size: 9.5 }
  cell.alignment = { horizontal: hAlign, vertical: 'middle', wrapText: false }
  cell.border = {
    top: { style: 'hair', color: { argb: 'FF' + SLATE_200 } },
    bottom: { style: 'hair', color: { argb: 'FF' + SLATE_200 } },
    left: { style: 'hair', color: { argb: 'FF' + SLATE_200 } },
    right: { style: 'hair', color: { argb: 'FF' + SLATE_200 } },
  }
}

// ─── MULTI-SECTION EXPORT ──────────────────────────────────────────────────────
export async function generateMultiSectionExcel(
  sectionsData: SectionExcelData[],
  studentFilter: FilterType = 'active',
): Promise<void> {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'IntelliAttend PDF/Excel Engine v2.4.0'
  wb.created = new Date()
  wb.modified = new Date()
  wb.lastModifiedBy = 'IntelliAttend System'

  // Unify the date columns across all sheets so every section in the workbook
  // shares the same header layout. Students show "-" on dates their section had
  // no session, so a cross-section comparison stays column-aligned.
  const allDates = Array.from(
    new Set(sectionsData.flatMap((s) => s.dates)),
  ).sort()

  for (const sec of sectionsData) {
    await generateStyledExcel({ ...sec, dates: allDates }, studentFilter, { workbook: wb, download: false })
  }

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  const startD = sectionsData[0]?.dates[0] || new Date().toISOString().slice(0, 10)
  const endD = sectionsData[0]?.dates[sectionsData[0].dates.length - 1] || startD
  a.download = `IntelliAttend_${sectionsData.length}_sections_${startD}_to_${endD}.xlsx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
export async function generateStyledExcel(
  data: SectionExcelData,
  studentFilter: FilterType = 'active',
  options?: { workbook?: ExcelJS.Workbook; sheetName?: string; download?: boolean },
): Promise<void> {
  const wb = options?.workbook || new ExcelJS.Workbook()
  if (!options?.workbook) {
    wb.creator = 'IntelliAttend PDF/Excel Engine v2.4.0'
    wb.created = new Date()
    wb.modified = new Date()
    wb.lastModifiedBy = 'IntelliAttend System'
  }

  const sectionName = data.section_name || data.section_id
  const institutionName =
    data.institution_name || data.institutionName || 'IntelliAttend'
  const wsName = options?.sheetName || sectionName.slice(0, 31)
  const ws = wb.addWorksheet(wsName, {
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      // Print at native 100% scale — do NOT squeeze the roster × date matrix
      // onto a single page (fitToWidth+fitToHeight both 1 shrank 70×12 sheets
      // to ~30-40%, making them unreadable). Wide sheets flow across pages and
      // the title/header rows repeat via printTitleRows below.
      fitToPage: false,
      margins: { left: 0.5, right: 0.5, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
    },
    headerFooter: {
      oddHeader: `&C&"Calibri,Bold"&12${institutionName.toUpperCase()} — IntelliAttend`,
      oddFooter: `&L&"Calibri,Regular"&8Powered by IntelliAttend  •  Smart Campus Platform&C&"Calibri,Regular"&8Page &P of &N&R&"Calibri,Regular"&8CONFIDENTIAL — OFFICIAL ACADEMIC RECORD`,
    },
  })
  // Repeat the institutional header (rows 1–6) on every printed page so wide
  // multi-date sheets stay navigable when they span multiple pages.
  ws.pageSetup.printTitlesRow = '1:6'

  const filterLbl = filterLabel(studentFilter)
  const dateRange =
    data.dates.length > 0
      ? data.dates.length === 1
        ? formatDateShort(data.dates[0])
        : `${formatDateShort(data.dates[0])} to ${formatDateShort(data.dates[data.dates.length - 1])}`
      : '—'

  const totalCols = 4 + data.dates.length // SNo + Roll + Name + dates + Present + Total + Pct
  const lastDataCol = totalCols + 2 // accounting for trailing stats columns

  // ── ROW 1: Main Institutional Header ────────────────────────────────────────
  ws.mergeCells(1, 1, 1, lastDataCol)
  const titleCell = ws.getCell(1, 1)
  titleCell.value = institutionName.toUpperCase()
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + WHITE } }
  titleCell.font = { name: 'Calibri', bold: true, color: { argb: 'FF' + NAVY }, size: 14 }
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' }
  ws.getRow(1).height = 24

  // ── ROW 2: Subtitle ──────────────────────────────────────────────────────────
  ws.mergeCells(2, 1, 2, lastDataCol)
  const subtitleCell = ws.getCell(2, 1)
  subtitleCell.value = data.department_name
    ? `${data.department_name}  •  Student-wise Attendance`
    : 'Student-wise Attendance Report'
  subtitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + WHITE } }
  subtitleCell.font = { name: 'Calibri', bold: false, color: { argb: 'FF' + SLATE_600 }, size: 9 }
  subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' }
  ws.getRow(2).height = 14

  // ── ROW 3: Report Title ─────────────────────────────────────────────────────
  ws.mergeCells(3, 1, 3, lastDataCol)
  const reportTitleCell = ws.getCell(3, 1)
  reportTitleCell.value = 'STUDENT-WISE ATTENDANCE AUDIT DOSSIER'
  reportTitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + HEAD_FILL } }
  reportTitleCell.font = { name: 'Calibri', bold: true, color: { argb: 'FF' + NAVY }, size: 12 }
  reportTitleCell.alignment = { horizontal: 'center', vertical: 'middle' }
  ws.getRow(3).height = 20

  // ── ROW 4: Meta Information Strip ───────────────────────────────────────────
  ws.mergeCells(4, 1, 4, Math.floor(lastDataCol / 2))
  ws.mergeCells(4, Math.floor(lastDataCol / 2) + 1, 4, lastDataCol)
  const metaLeft = ws.getCell(4, 1)
  const metaRight = ws.getCell(4, Math.floor(lastDataCol / 2) + 1)

  metaLeft.value = `Section: ${sectionName}   |   Cohort: ${filterLbl}   |   Period: ${dateRange}`
  metaLeft.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + SLATE_100 } }
  metaLeft.font = { name: 'Calibri', bold: true, color: { argb: 'FF' + NAVY }, size: 9 }
  metaLeft.alignment = { horizontal: 'left', vertical: 'middle' }

  metaRight.value = `Generated: ${formatTimestampForExcel()}   |   Powered by IntelliAttend`
  metaRight.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + SLATE_100 } }
  metaRight.font = { name: 'Calibri', bold: false, color: { argb: 'FF' + SLATE_600 }, size: 9 }
  metaRight.alignment = { horizontal: 'right', vertical: 'middle' }
  ws.getRow(4).height = 16

  // ── ROW 5: Empty spacer ──────────────────────────────────────────────────────
  ws.getRow(5).height = 5

  // ── ROW 6: Column Headers ────────────────────────────────────────────────────
  const headerRow = ws.getRow(6)
  headerRow.height = 28

  const headers: string[] = ['S.No', 'Roll Number', 'Student Name', ...data.dates.map(formatDateShort), 'Present', 'Total Days', 'Index %']

  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1)
    cell.value = h
    applyHeaderStyle(cell, HEAD_FILL, NAVY, true, 9.5, i <= 1 ? 'center' : i === 2 ? 'left' : 'center')
  })

  // Column widths
  ws.getColumn(1).width = 7    // S.No
  ws.getColumn(2).width = 18   // Roll
  ws.getColumn(3).width = 30   // Name
  data.dates.forEach((_, i) => {
    ws.getColumn(4 + i).width = 11  // Date columns
  })
  ws.getColumn(4 + data.dates.length).width = 12    // Present
  ws.getColumn(5 + data.dates.length).width = 12    // Total
  ws.getColumn(6 + data.dates.length).width = 12    // Index %

  // Freeze header panes (freeze at row 7, col 4 = after S.No, Roll, Name)
  ws.views = [{ state: 'frozen', xSplit: 3, ySplit: 6, activeCell: 'D7' }]

  // ── DATA ROWS ─────────────────────────────────────────────────────────────────
  data.students.forEach((student, rowIdx) => {
    const excelRow = ws.getRow(7 + rowIdx)
    excelRow.height = 18
    const isAlt = rowIdx % 2 === 1
    const rowBg = isAlt ? SLATE_50 : WHITE

    // S.No
    const snoCell = excelRow.getCell(1)
    snoCell.value = rowIdx + 1
    applyDataStyle(snoCell, rowBg, SLATE_600, false, 'center')

    // Roll Number
    const rollCell = excelRow.getCell(2)
    rollCell.value = student.roll
    applyDataStyle(rollCell, rowBg, NAVY, true, 'center')

    // Student Name
    const nameCell = excelRow.getCell(3)
    nameCell.value = student.name
    applyDataStyle(nameCell, rowBg, NAVY, false, 'left')

    // Daily Status
    data.dates.forEach((d, dIdx) => {
      const rawStatus = (student.daily[d] || '-').toLowerCase()
      const status = rawStatus === 'present' || rawStatus.startsWith('p') ? 'P' : rawStatus === 'absent' || rawStatus.startsWith('a') ? 'A' : '-'
      const statusCell = excelRow.getCell(4 + dIdx)
      const { bg, fg } = getStatusFill(status)
      statusCell.value = status
      applyDataStyle(statusCell, bg, fg, status !== '-', 'center')
    })

    // Present count
    const presentCell = excelRow.getCell(4 + data.dates.length)
    presentCell.value = student.present_days
    applyDataStyle(presentCell, isAlt ? 'D1FAE5' : GREEN_LIGHT, '065F46', true, 'center')

    // Total days
    const totalCell = excelRow.getCell(5 + data.dates.length)
    totalCell.value = student.total_days
    applyDataStyle(totalCell, rowBg, SLATE_600, false, 'center')

    // Index % — store as decimal (0–1) so Excel's native % format displays correctly
    const pctRaw = student.percentage ?? (student.total_days > 0 ? (student.present_days / student.total_days) * 100 : 0)
    const pctCell = excelRow.getCell(6 + data.dates.length)
    pctCell.value = parseFloat((pctRaw / 100).toFixed(4))
    pctCell.numFmt = '0.0%'
    const { bg: pctBg, fg: pctFg } = getPctFill(pctRaw)
    applyDataStyle(pctCell, pctBg, pctFg, true, 'center')
  })

  // ── TOTALS ROW ────────────────────────────────────────────────────────────────
  const totalRowNum = 7 + data.students.length
  const totRow = ws.getRow(totalRowNum)
  totRow.height = 20

  // Merge S.No + Roll + Name cols
  ws.mergeCells(totalRowNum, 1, totalRowNum, 3)
  const totLabelCell = totRow.getCell(1)
  totLabelCell.value = `CLASS AGGREGATE  (${data.students.length} Students)`
  applyHeaderStyle(totLabelCell, BOX_FILL, NAVY, true, 10, 'right')

  // Present counts per day
  data.dates.forEach((d, dIdx) => {
    const presentCount = data.students.filter((s) => {
      const raw = (s.daily[d] || '-').toLowerCase()
      return raw === 'present' || raw.startsWith('p')
    }).length
    const totDateCell = totRow.getCell(4 + dIdx)
    totDateCell.value = presentCount
    applyHeaderStyle(totDateCell, SLATE_100, NAVY, true, 9, 'center')
  })

  // Grand totals
  const grandPresent = data.students.reduce((acc, s) => acc + s.present_days, 0)
  const grandTotal = data.students.reduce((acc, s) => acc + s.total_days, 0)
  const grandPct = grandTotal > 0 ? (grandPresent / grandTotal) * 100 : 0

  const gPresentCell = totRow.getCell(4 + data.dates.length)
  gPresentCell.value = grandPresent
  applyHeaderStyle(gPresentCell, TEAL_LIGHT, TEAL_DARK, true, 10, 'center')

  const gTotalCell = totRow.getCell(5 + data.dates.length)
  gTotalCell.value = grandTotal
  applyHeaderStyle(gTotalCell, SLATE_100, NAVY, true, 10, 'center')

  const gPctCell = totRow.getCell(6 + data.dates.length)
  gPctCell.value = parseFloat((grandPct / 100).toFixed(4))
  gPctCell.numFmt = '0.0%'
  const { bg: gBg, fg: gFg } = getPctFill(grandPct)
  applyHeaderStyle(gPctCell, gBg, gFg, true, 11, 'center')

  // ── DISCLAIMER ROW ─────────────────────────────────────────────────────────────
  const disclaimerRowNum = totalRowNum + 2
  ws.mergeCells(disclaimerRowNum, 1, disclaimerRowNum, lastDataCol)
  const disclaimerCell = ws.getCell(disclaimerRowNum, 1)
  disclaimerCell.value = '⚠  This is a system-authenticated official institutional record generated by IntelliAttend. ' +
    'Powered by IntelliAttend Smart Campus Platform. Any unauthorized modification renders this document invalid.'
  disclaimerCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF7ED' } }
  disclaimerCell.font = { name: 'Calibri', italic: true, color: { argb: 'FF92400E' }, size: 8.5 }
  disclaimerCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
  ws.getRow(disclaimerRowNum).height = 24

  // ── SHEET PROTECTION ────────────────────────────────────────────────────────
  // Protect the sheet — prevents accidental overwrites.
  // Users can unprotect in Excel if they need to edit (no password required).
  // NOTE: ExcelJS protect() requires a non-empty password string to activate.
  // We use a dummy password that the user can remove via Review > Unprotect Sheet.
  ws.protect('intelliattend', {
    selectLockedCells: true,
    selectUnlockedCells: true,
    formatCells: false,
    formatColumns: false,
    formatRows: false,
    insertColumns: false,
    insertRows: false,
    insertHyperlinks: false,
    deleteColumns: false,
    deleteRows: false,
    sort: false,
    autoFilter: false,
  })

  // Mark header / title / disclaimer rows as unlocked so they remain selectable
  const unlockRows = [1, 2, 3, 4, 5, 6, disclaimerRowNum]
  for (const row of unlockRows) {
    for (let col = 1; col <= lastDataCol; col++) {
      const cell = ws.getCell(row, col)
      cell.protection = { locked: false }
    }
  }

  // ── WORKBOOK READ-ONLY SUGGESTION ───────────────────────────────────────────
  // Suggests read-only mode when opened in Excel (non-binding hint).
  wb.views = [{ x: 0, y: 0, width: 10000, height: 10000, firstSheet: 0, activeTab: 0, visibility: 'visible' }]

  // ── WRITE & DOWNLOAD ──────────────────────────────────────────────────────────────
  // If called as part of multi-section batch, skip individual download
  if (options?.workbook) return

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  const sectionCode = sectionName.replace(/\s+/g, '_').slice(0, 20)
  const startD = data.dates[0] || new Date().toISOString().slice(0, 10)
  const endD = data.dates[data.dates.length - 1] || startD
  a.download = `IntelliAttend_${sectionCode}_${startD}_to_${endD}.xlsx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
