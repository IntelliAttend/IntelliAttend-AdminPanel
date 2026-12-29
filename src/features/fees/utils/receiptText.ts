/** Single browser-owned IntelliAttend receipt template used for preview and printing. */
import { type FeeStudentInfo } from '../hooks/useFees'

export interface ReceiptInstitution {
  display_name?: string | null
  name?: string | null
  address_line1?: string | null
  address_line2?: string | null
  city?: string | null
  state?: string | null
  contact_phone?: string | null
}

export interface ReceiptTextData {
  number?: string
  student_id: string
  amount: number
  mode: string
  academic_year?: string | null
  period_label?: string | null
  received_at?: string
  received_from?: string | null
  received_by?: string | null
  reference?: string | null
  cancelled_at?: string | null
  account?: string | null
  due_after?: number | null
  splits?: Array<{ head: string; amount: number }>
}

const W = 35
const AMOUNT_W = 9
const SL_W = 4
const HEAD_W = W - SL_W - AMOUNT_W - 1

/** Every line is exactly W characters, so left/right edges never drift on paper. */
const fit = (text: string) => text.slice(0, W).padEnd(W)
const rule = (ch: string) => ch.repeat(W)
const center = (text: string) => fit(' '.repeat(Math.max(0, Math.floor((W - text.length) / 2))) + text)
const centerLines = (text: string): string[] => {
  const out: string[] = []
  let line = ''
  for (const word of text.trim().split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word
    if (candidate.length <= W) line = candidate
    else {
      if (line) out.push(center(line))
      line = word.length > W ? word.slice(0, W) : word
    }
  }
  if (line) out.push(center(line))
  return out
}
const money = (n: number) => n.toFixed(2).padStart(AMOUNT_W)
const fieldLines = (label: string, value: string): string[] => {
  const prefix = label ? `${label.padEnd(12)}: ` : '  '
  const indent = ' '.repeat(prefix.length)
  const limit = W - prefix.length
  const out: string[] = []
  let line = ''
  for (const word of (value || '-').split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word
    if (candidate.length <= limit) {
      line = candidate
    } else {
      if (line) out.push(fit((out.length ? indent : prefix) + line))
      line = word.length > limit ? word.slice(0, limit) : word
    }
  }
  if (line) out.push(fit((out.length ? indent : prefix) + line))
  return out.length ? out : [fit(prefix + '-')]
}

export function amountInWords(value: number): string {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  const part = (n: number): string => {
    const out: string[] = []
    const h = Math.floor(n / 100), rem = n % 100
    if (h) out.push(`${ones[h]} Hundred`)
    if (rem >= 20) out.push(`${tens[Math.floor(rem / 10)]}${rem % 10 ? ' ' + ones[rem % 10] : ''}`)
    else if (rem) out.push(ones[rem])
    return out.join(' ')
  }
  const n = Math.floor(Math.abs(value))
  if (!n) return 'Rupees Zero Only'
  const out: string[] = []
  const cr = Math.floor(n / 10000000), r1 = n % 10000000
  const lk = Math.floor(r1 / 100000), r2 = r1 % 100000
  const th = Math.floor(r2 / 1000), last = r2 % 1000
  if (cr) out.push(`${part(cr)} Crore`)
  if (lk) out.push(`${part(lk)} Lakh`)
  if (th) out.push(`${part(th)} Thousand`)
  if (last) out.push(part(last))
  return `Rupees ${out.join(' ')} Only`
}

export function buildReceiptText(
  r: ReceiptTextData,
  student?: FeeStudentInfo,
  institution?: ReceiptInstitution,
): string {
  const received = r.received_at ? new Date(r.received_at) : null
  const dateStr = received ? received.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'
  const timeStr = received ? received.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-'
  const classStr = [student?.class_level, student?.section && `Sec ${student.section}`].filter(Boolean).join(' - ') || '-'
  const total = r.splits?.length
    ? r.splits.reduce((s, item) => s + (Number(item.amount) || 0), 0)
    : Number(r.amount) || 0
  const modeLabel = r.mode.charAt(0).toUpperCase() + r.mode.slice(1).toLowerCase()
  const instName = institution?.display_name || institution?.name || 'IntelliAttend'

  const lines: string[] = [
    rule('='),
    fit(''),
    ...centerLines(instName),
  ]
  for (const addr of [institution?.address_line1, institution?.address_line2, institution?.city, institution?.state]) {
    if (addr?.trim()) lines.push(...centerLines(addr.trim()))
  }
  if (institution?.contact_phone?.trim()) lines.push(center(`Phone: ${institution.contact_phone.trim()}`))
  lines.push(
    rule('='),
    center('FEE RECEIPT'),
    rule('-'),
    ...fieldLines('Receipt No', r.number || '(assigned on confirm)'),
    ...fieldLines('Date', dateStr),
    ...fieldLines('Time', timeStr),
    ...fieldLines('Academic Yr', r.academic_year || r.period_label || '-'),
    ...fieldLines('Student Name', student?.name || r.student_id),
    ...fieldLines('Admission', student?.admission_no || '-'),
    ...fieldLines('Class', classStr),
    ...fieldLines('Village', student?.village || '-'),
    ...fieldLines('Received Fr', r.received_from || '-'),
    ...fieldLines('Mode', modeLabel),
    ...fieldLines('Reference', r.reference || (modeLabel === 'Cash' ? 'N/A (Cash)' : '-')),
    ...(modeLabel !== 'Cash' && r.account ? fieldLines('Account', r.account) : []),
    rule('-'),
  )
  if (r.cancelled_at) lines.push('', center('*** CANCELLED ***'))

  lines.push(
    fit(`${'#'.padStart(SL_W - 1)} ${'Particulars'.padEnd(HEAD_W)} ${'Amount'.padStart(AMOUNT_W)}`),
    rule('-'),
  )
  const items = r.splits?.length ? r.splits : [{ head: 'Fee', amount: total }]
  items.forEach((item, idx) => {
    const words = (item.head || 'Fee').split(/\s+/)
    let part = ''
    let first = true
    for (const word of words) {
      const candidate = part ? `${part} ${word}` : word
      if (candidate.length <= HEAD_W) {
        part = candidate
      } else {
        lines.push(fit(`${String(idx + 1).padStart(SL_W - 1)} ${part.padEnd(HEAD_W)} ${money(first ? item.amount : 0)}`))
        first = false
        part = word.length > HEAD_W ? word.slice(0, HEAD_W) : word
      }
    }
    lines.push(fit(`${String(idx + 1).padStart(SL_W - 1)} ${part.padEnd(HEAD_W)} ${money(first ? item.amount : 0)}`))
  })

  lines.push(
    rule('-'),
    fit(`${'TOTAL FEE PAID'.padEnd(W - AMOUNT_W - 1)} ${money(total)}`),
    rule('-'),
    ...fieldLines('', amountInWords(total)),
    fit('BALANCE DUE'),
    money(r.due_after ?? 0).padStart(W),
    rule('-'),
    '',
    center('Cashier'),
    center('___________________'),
    center(r.received_by || 'IntelliAttend'),
    '',
    rule('-'),
    center('Powered by IntelliAttend'),
    rule('='),
  )
  return lines.map((l) => l || fit('')).join('\r\n') + '\r\n'
}
