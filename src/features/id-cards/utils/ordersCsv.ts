import type { CardOrderMock, CardTemplateMock, PersonMock } from '../types'

const CSV_HEADER = 'Order Ref,Recipient Person,Template,Status'

/** RFC 4180 escaping: quote fields containing comma, quote or newline. */
export function escapeCsv(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function buildOrdersCsv(
  orders: CardOrderMock[],
  people: PersonMock[],
  templates: CardTemplateMock[],
): string {
  const personById = new Map(people.map((person) => [person.id, person]))
  const templateById = new Map(templates.map((template) => [template.id, template]))
  const rows = orders.map((order) => [
    order.ref,
    personById.get(order.personId)?.name ?? order.personId,
    templateById.get(order.templateId)?.code ?? '—',
    order.status,
  ].map(escapeCsv).join(','))
  return [CSV_HEADER, ...rows].join('\r\n')
}

/** Reports-style client-side download: Blob + temporary anchor, no server call. */
export function downloadCsv(csv: string, fileName: string): void {
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Some browsers cancel the download if the URL is revoked in the same tick.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
