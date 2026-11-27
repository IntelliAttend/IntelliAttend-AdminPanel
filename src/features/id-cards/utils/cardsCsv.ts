import type { CardTemplateMock, LogicalCardMock, PersonMock } from '../types'
import { escapeCsv } from './ordersCsv.ts'

const CSV_HEADER = 'Card ID,Cardholder,Template,Verification Code,Status'

/**
 * Builds the Cards Directory CSV from the rows currently on screen. The caller
 * supplies the already-filtered cards, so the status/search filters are honoured.
 */
export function buildCardsCsv(
  cards: LogicalCardMock[],
  people: PersonMock[],
  templates: CardTemplateMock[],
): string {
  const personById = new Map(people.map((person) => [person.id, person]))
  const templateById = new Map(templates.map((template) => [template.id, template]))
  const rows = cards.map((card) => [
    card.id,
    personById.get(card.personId)?.name ?? card.personId,
    templateById.get(card.templateId)?.code ?? '—',
    card.verificationRef,
    card.status,
  ].map(escapeCsv).join(','))
  return [CSV_HEADER, ...rows].join('\r\n')
}
