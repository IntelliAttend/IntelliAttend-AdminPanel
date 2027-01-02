/**
 * The Admin Panel's single standard print template.
 *
 * Every printable document (vouchers, fee receipts, lists) uses this exact
 * letterhead band, institution block, title placement, footer and border
 * styling — only the data changes. Keep all print output on this template.
 */
import jsPDF from 'jspdf'
import type { InstitutionIdentity } from '@hooks/useMeContext'
import logoSquare from '@assets/logo_square.png'
import collegeLogoAsset from '@assets/college_logo.png'
import collegeCrestAsset from '@assets/college_crest.png'

export const PRINT_BLUE: [number, number, number] = [21, 101, 192]
export const PRINT_NAVY: [number, number, number] = [22, 48, 84]
export const PRINT_GREY: [number, number, number] = [100, 116, 139]
export const PRINT_LIGHT: [number, number, number] = [241, 245, 249]
export const PRINT_BORDER: [number, number, number] = [203, 213, 225]
/** Admin Panel brand palette: teal-700 / lime-500 (matches panel brandTeal). */
export const PRINT_TEAL: [number, number, number] = [15, 118, 110]
export const PRINT_LIME: [number, number, number] = [132, 204, 22]

export interface PrintInstitution {
  name?: string | null
  display_name?: string | null
  code?: string | null
  affiliation_board?: string | null
  affiliation_code?: string | null
  managing_trust_name?: string | null
  website_url?: string | null
  district?: string | null
  official_codes?: Record<string, string>
  logo_url?: string | null
  watermark_url?: string | null
  branding?: {
    watermark_mode?: string
    watermark_apply_to?: Record<string, boolean>
    primary_color?: string | null
  }
  fiscal_year_start_month?: number | null
  address?: InstitutionIdentity['address'] | null
  contact?: InstitutionIdentity['contact'] | null
}

/** Fiscal-style session label, e.g. "Session : 2026 - 27". */
export function printSessionLabel(
  institution?: PrintInstitution | null,
  dateValue?: string | null,
): string {
  const startMonth = Math.min(12, Math.max(1, institution?.fiscal_year_start_month || 4))
  const now = dateValue ? new Date(`${dateValue.slice(0, 10)}T00:00:00`) : new Date()
  const ref = Number.isNaN(now.getTime()) ? new Date() : now
  const startYear = ref.getMonth() + 1 >= startMonth ? ref.getFullYear() : ref.getFullYear() - 1
  return `Session : ${startYear} - ${String(startYear + 1).slice(2)}`
}

export const printMoney = (value: number): string =>
  `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0)}`

export const printShortDate = (value: string | null | undefined): string => {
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

export function printAmountInWords(amount: number): string {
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

export function printInstitutionLines(institution?: PrintInstitution | null): string[] {
  if (!institution) return ['IntelliAttend']
  const codes = institution.official_codes ?? {}
  const board = [
    institution.affiliation_board, institution.affiliation_code,
    codes.board_school_code, codes.udise_code, codes.aishe_code,
  ].filter(Boolean).join('  |  ')
  const address = institution.address
  const addressLine = address
    ? [address.line1, address.line2, address.city,
        institution.district && institution.district !== address.city ? institution.district : null,
        address.state, address.postal_code].filter(Boolean).join(', ')
    : ''
  const contact = institution.contact
  const contactLine = [contact?.phone, contact?.email, institution.website_url]
    .filter(Boolean).join('  •  ')
  return [
    institution.managing_trust_name,
    institution.display_name || institution.name || 'IntelliAttend',
    board || null,
    addressLine || null,
    contactLine || null,
  ].filter(Boolean) as string[]
}

let cachedLogo: string | null = null

/** Load the IntelliAttend mark once (white version for the blue band). */
export function loadPrintLogo(): Promise<string | null> {
  if (cachedLogo) return Promise.resolve(cachedLogo)
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) { resolve(null); return }
        ctx.drawImage(img, 0, 0)
        // Recolor to white so the mark reads on the blue letterhead band.
        ctx.globalCompositeOperation = 'source-in'
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        cachedLogo = canvas.toDataURL('image/png')
        resolve(cachedLogo)
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = logoSquare as string
  })
}

let cachedColorLogo: string | null = null

/** Load the original coloured mark for the watermark. */
export function loadColorPrintLogo(): Promise<string | null> {
  if (cachedColorLogo) return Promise.resolve(cachedColorLogo)
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) { resolve(null); return }
        ctx.drawImage(img, 0, 0)
        cachedColorLogo = canvas.toDataURL('image/png')
        resolve(cachedColorLogo)
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = logoSquare as string
  })
}

let cachedInstitutionLogo: { data: string; width: number; height: number } | null = null
let cachedInstitutionLogoUrl: string | null = null

const BUNDLED_INSTITUTION_LOGOS: Record<string, string> = {
  'college_logo.png': collegeLogoAsset as string,
  'college_crest.png': collegeCrestAsset as string,
}

/** Load the logged-in institution's own logo (from its profile) once. */
export function loadInstitutionPrintLogo(url?: string | null): Promise<unknown> {
  if (!url) return Promise.resolve(null)
  if (cachedInstitutionLogoUrl === url && cachedInstitutionLogo) {
    return Promise.resolve(cachedInstitutionLogo)
  }
  const basename = url.split('/').pop() || url
  const src = BUNDLED_INSTITUTION_LOGOS[basename] || url
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) { resolve(null); return }
        ctx.drawImage(img, 0, 0)
        cachedInstitutionLogo = {
          data: canvas.toDataURL('image/png'),
          width: img.naturalWidth,
          height: img.naturalHeight,
        }
        cachedInstitutionLogoUrl = url
        resolve(cachedInstitutionLogo)
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** Faint centred IntelliAttend watermark (mark + two-tone wordmark). */
export function drawStandardWatermark(doc: jsPDF) {
  if (!cachedColorLogo) return
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  doc.saveGraphicsState()
  doc.setGState(new (doc as unknown as { GState: new (o: object) => unknown }).GState({ opacity: 0.09 }))
  const logoWidth = 46
  const logoHeight = 35
  doc.addImage(cachedColorLogo, 'PNG', width / 2 - logoWidth / 2 - 16, height / 2 - logoHeight - 8, logoWidth, logoHeight)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(32)
  const first = 'Intelli'
  const second = 'Attend'
  const totalW = doc.getTextWidth(first) + doc.getTextWidth(second)
  let tx = width / 2 - totalW / 2 + 20
  const ty = height / 2 + 4
  doc.setTextColor(...PRINT_TEAL)
  doc.text(first, tx, ty)
  tx += doc.getTextWidth(first)
  doc.setTextColor(...PRINT_LIME)
  doc.text(second, tx, ty)
  doc.restoreGraphicsState()
}

/** Standard bordered letterhead (ledger-report reference layout). Returns y below header. */
export function drawStandardHeader(
  doc: jsPDF,
  institution: PrintInstitution | null | undefined,
  title: string,
  subtitle?: string,
  sessionDate?: string | null,
): number {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  const lines = printInstitutionLines(institution)
  const TEAL = PRINT_TEAL
  const LIME = PRINT_LIME

  // Double rounded border with bottom-right echo (teal outer, lime inner).
  doc.setDrawColor(...TEAL)
  doc.setLineWidth(0.7)
  doc.roundedRect(6.6, 6.6, width - 13.2, height - 13.2, 4, 4)
  doc.setLineWidth(0.85)
  doc.roundedRect(5, 5, width - 10, height - 10, 4, 4)
  doc.setDrawColor(...LIME)
  doc.setLineWidth(0.4)
  doc.roundedRect(7.5, 7.5, width - 15, height - 15, 3, 3)

  // Top-left: institute logo (fallback: IntelliAttend mark), divider,
  // then institute name block from the logged-in institution's record.
  if (cachedInstitutionLogo) {
    const boxW = 17
    const boxH = 12.5
    const scale = Math.min(boxW / cachedInstitutionLogo.width, boxH / cachedInstitutionLogo.height)
    const dw = cachedInstitutionLogo.width * scale
    const dh = cachedInstitutionLogo.height * scale
    doc.addImage(cachedInstitutionLogo.data, 'PNG', 10 + (boxW - dw) / 2, 9.5 + (boxH - dh) / 2, dw, dh)
  } else {
    const logo = cachedColorLogo ?? cachedLogo
    if (logo) {
      doc.addImage(logo, 'PNG', 10, 9, 15, 11.5)
    }
  }

  doc.setDrawColor(...TEAL)
  doc.setLineWidth(0.4)
  doc.line(29, 10, 29, 27)

  if (institution?.managing_trust_name) {
    doc.setFontSize(7.5)
    doc.setTextColor(...PRINT_GREY)
    doc.text(institution.managing_trust_name.slice(0, 90), 31.5, 12)
  }
  const nameText = (institution?.display_name || institution?.name || lines[0] || 'IntelliAttend').toUpperCase()
  doc.setTextColor(...PRINT_NAVY)
  doc.setFont('helvetica', 'bold')
  let nameSize = 15
  doc.setFontSize(nameSize)
  while (doc.getTextWidth(nameText) > width - 125 && nameSize > 9) {
    nameSize -= 1
    doc.setFontSize(nameSize)
  }
  doc.text(nameText, 31.5, 14.5)

  doc.setFontSize(8.5)
  doc.setTextColor(...PRINT_GREY)
  const codes = institution?.official_codes ?? {}
  const affiliation = [institution?.affiliation_board, institution?.affiliation_code, codes.board_school_code, codes.udise_code, codes.aishe_code]
    .filter(Boolean).join('  |  ').trim()
  if (affiliation) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(...PRINT_NAVY)
    doc.text(doc.splitTextToSize(affiliation.toUpperCase(), width - 125)[0] || '', 31.5, 19.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...PRINT_GREY)
    doc.text(printSessionLabel(institution, sessionDate), 31.5, 23.5)
  } else {
    const addr = lines[1] ? doc.splitTextToSize(lines[1], width - 125)[0] || '' : ''
    if (addr) doc.text(addr, 31.5, 19.5)
    doc.text(printSessionLabel(institution, sessionDate), 31.5, 23.5)
  }

  // Top-right: document title, subtitle (period/filters), generated line.
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(...PRINT_NAVY)
  doc.text(title.toUpperCase(), width - 11, 13.5, { align: 'right' })
  if (subtitle) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...PRINT_GREY)
    const subLines = doc.splitTextToSize(subtitle, width * 0.42).slice(0, 2)
    subLines.forEach((line: string, i: number) => doc.text(line, width - 11, 17.5 + i * 3.6, { align: 'right' }))
  }
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...PRINT_GREY)
  doc.text(
    `Generated: ${new Date().toLocaleString('en-IN')}`,
    width - 11,
    22.5,
    { align: 'right' },
  )

  // Navy rule beneath the header block.
  doc.setDrawColor(...PRINT_NAVY)
  doc.setLineWidth(0.5)
  doc.line(11, 25, width - 11, 25)
  return 29.5
}

/** Standard footer: swoosh bottom-left, powered/generated line above the border. */
export function drawStandardFooter(doc: jsPDF, label = 'IntelliAttend — system generated document') {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  const TEAL: [number, number, number] = [15, 118, 110]
  const LIME: [number, number, number] = [132, 204, 22]

  // Swoosh bands bottom-left (lime over teal), clipped by the inner border.
  doc.setFillColor(...LIME)
  doc.triangle(8, height - 13, width * 0.38, height - 13, 8, height - 19, 'F')
  doc.setFillColor(...TEAL)
  doc.triangle(8, height - 8.5, width * 0.34, height - 8.5, 8, height - 14.5, 'F')

  void label
  const y = height - 11
  const first = 'powered by'
  const second = 'IntelliAttend'
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(9)
  const w1 = doc.getTextWidth(first)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  const w2 = doc.getTextWidth(second)
  const endX = width - 17
  const startX = endX - w1 - 2 - w2
  doc.setDrawColor(...LIME)
  doc.setLineWidth(0.6)
  doc.line(width * 0.42, y - 1, startX - 3, y - 1)
  doc.line(endX + 3, y - 1, width - 11, y - 1)
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(9)
  doc.setTextColor(...PRINT_GREY)
  doc.text(first, startX, y)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...TEAL)
  doc.text(second, startX + w1 + 2, y)
}

/** Standard labelled field (grey uppercase label, navy value). */
export function printField(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  y: number,
  width: number,
  options: { bold?: boolean } = {},
) {
  doc.setTextColor(...PRINT_GREY)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text(label.toUpperCase(), x, y)
  doc.setTextColor(...PRINT_NAVY)
  doc.setFont('helvetica', options.bold ? 'bold' : 'normal')
  doc.setFontSize(options.bold ? 11 : 9.5)
  const lines = doc.splitTextToSize(value || '—', width)
  doc.text(lines, x, y + 4.5)
  return 4.5 + lines.length * 4.2
}

/** Standard amount band used on vouchers and receipts. */
export function drawStandardAmountBand(
  doc: jsPDF,
  y: number,
  amount: number,
  rightTop: string,
  rightBottom: string,
) {
  const width = doc.internal.pageSize.getWidth()
  doc.setFillColor(...PRINT_LIGHT)
  doc.setDrawColor(...PRINT_BORDER)
  doc.roundedRect(14, y, width - 28, 24, 2, 2, 'FD')
  doc.setTextColor(...PRINT_NAVY)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(printMoney(amount), 18, y + 10)
  doc.setFontSize(7.5)
  doc.setTextColor(...PRINT_GREY)
  doc.setFont('helvetica', 'normal')
  doc.text(printAmountInWords(amount), 18, y + 16)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...PRINT_NAVY)
  doc.text(rightTop, width - 18, y + 10, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...PRINT_GREY)
  doc.text(rightBottom, width - 18, y + 16, { align: 'right' })
  return y + 31
}

/** Standard signature block (three sign-off lines with bordered rules). */
export function drawStandardSignatures(
  doc: jsPDF,
  top: number,
  labels: string[] = ['Prepared By', 'Verified By', 'Authorised Signatory'],
) {
  const width = doc.internal.pageSize.getWidth()
  const slotWidth = (width - 28) / labels.length
  labels.forEach((label, index) => {
    const x = 14 + slotWidth * index
    doc.setDrawColor(...PRINT_BORDER)
    doc.line(x + 4, top + 12, x + slotWidth - 8, top + 12)
    doc.setTextColor(...PRINT_GREY)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.text(label, x + 4, top + 17)
  })
}
