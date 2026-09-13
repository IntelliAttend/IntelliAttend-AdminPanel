import jsPDF from 'jspdf'
import {
  BRAND_TEAL,
  BRAND_NAVY,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
  TEXT_MUTED,
  BORDER_COLOR,
  BORDER_LIGHT,
  INSTITUTION_NAME,
  INSTITUTION_SUBTITLE,
  INSTITUTION_ACCREDITATION,
  DEFAULT_DEPARTMENT,
  WATERMARK_TEXT_OPACITY,
  WATERMARK_TEXT_SIZE,
  WATERMARK_DIAGONAL_SPACING,
  WATERMARK_TEXT,
  WATERMARK_LOGO_OPACITY,
  WATERMARK_LOGO_WIDTH,
  APPLOGO_ASPECT,
  PAGE_W,
  PAGE_H,
  MARGIN,
  LOGO_HEIGHT,
  LOGO_GAP,
  CREST_ASPECT,
  HEADER_INNER_PAD,
  HEADER_TOP_Y,
  HEADER_BAND_GAP,
  HEADER_LOGO_RAISE,
  HEADER_LOGO_RIGHT_SHIFT,
  HEADER_LOGO_LEFT_SHIFT,
  HEADER_LOGO_UP,
} from './config'
import { formatTimestamp } from './helpers'

// ─── DECORATIVE BANK-STATEMENT BORDER ────────────────────────────────────────
export function drawPageBorder(doc: jsPDF) {
  const pw = doc.internal.pageSize.getWidth() || PAGE_W
  const ph = doc.internal.pageSize.getHeight() || PAGE_H
  const inset = 7.5 // 7.5mm border inset

  // Outer primary frame
  doc.setDrawColor(215, 222, 232)
  doc.setLineWidth(0.35)
  doc.rect(inset, inset, pw - inset * 2, ph - inset * 2)

  // Inner subtle hairline frame (classic bank security frame)
  doc.setDrawColor(238, 242, 246)
  doc.setLineWidth(0.2)
  doc.rect(inset + 1.2, inset + 1.2, pw - (inset + 1.2) * 2, ph - (inset + 1.2) * 2)

  // Top authority accent bar (3mm teal stripe)
  doc.setFillColor(...BRAND_TEAL)
  doc.rect(inset, inset, pw - inset * 2, 2.2, 'F')

  // Corner security marks (tiny 2.5mm tick marks)
  const tick = 2.5
  doc.setDrawColor(...BRAND_TEAL)
  doc.setLineWidth(0.5)
  // Top-left corner tick
  doc.line(inset, inset, inset + tick, inset)
  doc.line(inset, inset, inset, inset + tick)
  // Top-right corner tick
  doc.line(pw - inset - tick, inset, pw - inset, inset)
  doc.line(pw - inset, inset, pw - inset, inset + tick)
  // Bottom-left corner tick
  doc.line(inset, ph - inset, inset + tick, ph - inset)
  doc.line(inset, ph - inset - tick, inset, ph - inset)
  // Bottom-right corner tick
  doc.line(pw - inset - tick, ph - inset, pw - inset, ph - inset)
  doc.line(pw - inset, ph - inset - tick, pw - inset, ph - inset)
}

// ─── WATERMARK ENGINE (Subtle institutional security mark behind content) ────
// Classic bank-statement style: a single sparse diagonal text band, very faint.
// Deliberately text-only — an image mark reads as a pasted picture, not a watermark.
export function drawWatermark(
  doc: jsPDF,
  /* eslint-disable @typescript-eslint/no-unused-vars -- API parity with callers */
  _collegeLogoBase64?: string,
  appLogoBase64?: string,
  /* eslint-enable @typescript-eslint/no-unused-vars */
) {
  const pw = doc.internal.pageSize.getWidth() || PAGE_W
  const ph = doc.internal.pageSize.getHeight() || PAGE_H

  // Sparse diagonal security-text band
  doc.saveGraphicsState()
  try {
    const diagGState = new (doc as any).GState({ opacity: WATERMARK_TEXT_OPACITY })
    doc.setGState(diagGState)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(WATERMARK_TEXT_SIZE)
    doc.setTextColor(...BRAND_NAVY)

    // Full diagonal stripes advancing down-right; spacing measured along the page normal
    const step = WATERMARK_DIAGONAL_SPACING
    const startY = -(ph / 2)
    const endY = ph + ph / 2

    for (let y0 = startY; y0 < endY; y0 += step) {
      doc.text(WATERMARK_TEXT, -50, y0, { angle: 45 })
    }
  } catch {
    // Fallback
  }
  doc.restoreGraphicsState()

  // App-logo (same as the header's right-side logo) as a faint centered watermark
  if (appLogoBase64) {
    const w = WATERMARK_LOGO_WIDTH
    const h = w / APPLOGO_ASPECT
    doc.saveGraphicsState()
    try {
      doc.setGState(new (doc as any).GState({ opacity: WATERMARK_LOGO_OPACITY }))
      // unique alias required: reusing the header's no-alias cache breaks in jsPDF 4.x
      doc.addImage(appLogoBase64, 'PNG', (pw - w) / 2, (ph - h) / 2, w, h, 'app-logo-wm', 'FAST')
    } catch {
      // Fallback
    }
    doc.restoreGraphicsState()
  }
}

interface HeaderRow {
  text: string
  size: number
  bold?: boolean
  color: [number, number, number]
  maxWidth: number
  align: 'left' | 'center'
  step: number // line-to-line leading (mm)
  after: number // spacing after the whole row (mm)
}

function drawHeaderRows(
  doc: jsPDF,
  rows: HeaderRow[],
  x: number,
  startY: number,
): number {
  let cy = startY
  rows.forEach((row) => {
    doc.setFont('helvetica', row.bold ? 'bold' : 'normal')
    doc.setFontSize(row.size)
    doc.setTextColor(...row.color)
    const lines = doc.splitTextToSize(row.text, Math.max(10, row.maxWidth)) as string[]
    lines.forEach((line) => {
      doc.text(line, x, cy, { align: row.align })
      cy += row.step
    })
    cy += row.after
  })
  return cy
}

// ─── PAGE 1 HEADER (Measured 3-Zone Grid: Left Logo | Center Text | Right Logo) ──
export interface HeaderOptions {
  collegeLogoBase64?: string
  appLogoBase64?: string
  department?: string
  reportTitle?: string
  dateLabel: string
  filterLabel: string
  reportId: string
  overallPercentage?: number
  isFull: boolean
}

export function drawPageHeader(doc: jsPDF, opts: HeaderOptions): number {
  const pw = doc.internal.pageSize.getWidth() || PAGE_W
  let y = MARGIN.top

  if (opts.isFull) {
    // ─── FULL COVER/FIRST-PAGE HEADER ──────────────────────────────
    const headerLeft = HEADER_INNER_PAD
    const headerRight = pw - HEADER_INNER_PAD
    const textCenter = pw / 2
    const topY = HEADER_TOP_Y // baseline 14.5: name glyph tops (~10.6) clear the teal bar (7.5–9.7)

    // Logo boxes: equal height, native aspect ratios (no distortion, balanced weight)
    const leftLogoW = LOGO_HEIGHT * CREST_ASPECT
    const rightLogoW = LOGO_HEIGHT * APPLOGO_ASPECT

    // Fixed non-overlapping zones: [left, logo] [center text] [logo, right]
    const leftLogoX = headerLeft + HEADER_LOGO_LEFT_SHIFT
    const leftZoneRight = leftLogoX + leftLogoW
    const rightZoneLeft = headerRight - rightLogoW + HEADER_LOGO_RIGHT_SHIFT
    const centerW = rightZoneLeft - leftZoneRight - LOGO_GAP * 2

    const dept = opts.department || DEFAULT_DEPARTMENT
    const title = opts.reportTitle || 'DAILY ATTENDANCE / ABSENTEES REPORT'

    const maxWidth = pw - headerLeft - (pw - headerRight)

    // Band A — institutional identity, centered across the full header width.
    // No logos on this band, so nothing can ever collide with the heading.
    const bandARows: HeaderRow[] = [
      { text: INSTITUTION_NAME, size: 11, bold: true, color: BRAND_NAVY, maxWidth, align: 'center', step: 4.2, after: 0.6 },
      { text: INSTITUTION_SUBTITLE, size: 7, bold: false, color: TEXT_SECONDARY, maxWidth, align: 'center', step: 3, after: 0.6 },
      { text: INSTITUTION_ACCREDITATION, size: 5.8, bold: false, color: TEXT_MUTED, maxWidth, align: 'center', step: 2.6, after: 2.8 },
    ]
    const bandABottom = drawHeaderRows(doc, bandARows, textCenter, topY)

    // Band B — report identity flanked by the two brand logos
    const bandBTop = bandABottom + HEADER_BAND_GAP
    const bandBRows: HeaderRow[] = [
      { text: dept, size: 8.5, bold: true, color: BRAND_NAVY, maxWidth: centerW, align: 'center', step: 3.7, after: 0.8 },
      { text: title, size: 10.5, bold: true, color: BRAND_TEAL, maxWidth: centerW, align: 'center', step: 4, after: 1.8 },
      { text: `${opts.dateLabel}   \u2014   ${opts.filterLabel}`, size: 7.5, bold: false, color: TEXT_SECONDARY, maxWidth: centerW, align: 'center', step: 3.1, after: 0 },
    ]

    // Logos sit beside the dept/title rows, raised above the band top;
// HEADER_LOGO_UP adds the requested upward nudge.
    const logoTop = Math.max(bandABottom - 1, bandBTop - HEADER_LOGO_RAISE) - HEADER_LOGO_UP

    // Left: MRCET college crest
    if (opts.collegeLogoBase64) {
      doc.addImage(opts.collegeLogoBase64, 'PNG', leftLogoX, logoTop, leftLogoW, LOGO_HEIGHT, undefined, 'FAST')
    }

    // Right: IntelliAttend logo (no tagline below)
    if (opts.appLogoBase64) {
      doc.addImage(opts.appLogoBase64, 'PNG', rightZoneLeft, logoTop, rightLogoW, LOGO_HEIGHT, undefined, 'FAST')
    }

    // Center Band B text
    const blockBottom = drawHeaderRows(doc, bandBRows, textCenter, bandBTop)

    // Bottom teal divider (full header width)
    const dividerY = blockBottom + 5
    doc.setDrawColor(...BRAND_TEAL)
    doc.setLineWidth(0.6)
    doc.line(headerLeft, dividerY, headerRight, dividerY)

    y = dividerY + 6

    // 5. STATUS SUMMARY INDICATOR BAR (If overall percentage provided)
    if (opts.overallPercentage !== undefined && opts.overallPercentage !== null) {
      const barH = 5
      const contentW = PAGE_W - MARGIN.left - MARGIN.right
      doc.setFillColor(241, 245, 249) // light gray bg
      doc.roundedRect(MARGIN.left, y, contentW, barH, 1, 1, 'F')

      // Filled portion
      const pct = Math.min(100, Math.max(0, opts.overallPercentage))
      const filledW = (contentW * pct) / 100
      let barColor: [number, number, number] = [16, 185, 129] // green
      if (pct < 65) barColor = [239, 68, 68] // red
      else if (pct < 75) barColor = [245, 158, 11] // amber

      doc.setFillColor(...barColor)
      doc.roundedRect(MARGIN.left, y, Math.max(2, filledW), barH, 1, 1, 'F')

      // Text on status bar
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(6.5)
      doc.setTextColor(255, 255, 255)
      if (pct > 25) {
        doc.text(`ATTENDANCE INDEX: ${pct.toFixed(1)}%`, MARGIN.left + 4, y + 3.7)
      } else {
        doc.setTextColor(...TEXT_PRIMARY)
        doc.text(`ATTENDANCE INDEX: ${pct.toFixed(1)}%`, MARGIN.left + filledW + 4, y + 3.7)
      }

      y += barH + 6
    } else {
      y += 2
    }

    return y
  } else {
    // ─── CONTINUATION PAGES (PAGE 2+) ───────────────────────────────
    // Per report spec: the header card appears ONLY on the front page.
    // Continuation pages start content straight from the top margin — no
    // college block, no logos, no divider.
    return MARGIN.top
  }
}

// ─── FOOTER (Bank-Statement Polish on Every Page) ────────────────────────────
export function drawFooter(
  doc: jsPDF,
  reportId: string,
  pageNum: number,
  totalPages: number,
) {
  const pw = doc.internal.pageSize.getWidth() || PAGE_W
  const ph = doc.internal.pageSize.getHeight() || PAGE_H
  const y = ph - MARGIN.bottom + 5
  const left = MARGIN.left
  const right = pw - MARGIN.right

  // Double hairline separator (Bank Statement Style)
  doc.setDrawColor(...BORDER_COLOR)
  doc.setLineWidth(0.3)
  doc.line(left, y - 3, right, y - 3)

  doc.setDrawColor(...BORDER_LIGHT)
  doc.setLineWidth(0.15)
  doc.line(left, y - 2, right, y - 2)

  // Top line of footer: Powered by + Page Count
  doc.setFontSize(6.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...BRAND_TEAL)
  doc.text('Powered by IntelliAttend', left, y + 1)

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...TEXT_SECONDARY)
  doc.text(' \u2022 Smart Campus Attendance Intelligence', left + 31, y + 1)

  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...TEXT_PRIMARY)
  doc.text(`Page ${pageNum} of ${totalPages}`, right, y + 1, { align: 'right' })

  // Middle line: Report ID & Generation Timestamp
  doc.setFontSize(6)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...TEXT_MUTED)
  doc.text(`Report ID: ${reportId}   \u2022   Generated: ${formatTimestamp()}`, left, y + 4.5)

  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...TEXT_SECONDARY)
  doc.text('CONFIDENTIAL \u2022 OFFICIAL ACADEMIC AUDIT', right, y + 4.5, { align: 'right' })

  // Bottom line: Tamper-evident disclaimer
  doc.setFontSize(5)
  doc.setFont('helvetica', 'italic')
  doc.setTextColor(148, 163, 184)
  doc.text(
    'This is a system-authenticated institutional record. Generated via IntelliAttend engine. Any unauthorized tampering invalidates this document.',
    left,
    y + 7.8,
  )
}