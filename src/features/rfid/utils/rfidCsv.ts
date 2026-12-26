import { escapeCsv } from '../../id-cards/utils/ordersCsv.ts'
import type { LifecycleEventMock, PersonMock, RfidCredentialMock } from '../../id-cards/types'

const INVENTORY_HEADER = 'UID,Card Type,Registered,Assigned Person,Linked Card,Status'
const LOG_HEADER = 'Event,Date & time,UID,Person,Card ID,Zone,Result,Description'

/** Export exactly the inventory rows currently visible (search + status filter applied by caller). */
export function buildRfidInventoryCsv(
  items: RfidCredentialMock[],
  people: PersonMock[],
): string {
  const personById = new Map(people.map((person) => [person.id, person]))
  const rows = items.map((item) => [
    item.uid,
    item.cardType,
    item.registeredAt.slice(0, 10),
    personById.get(item.personId ?? '')?.name ?? item.personId ?? '—',
    item.cardId ?? '—',
    item.status,
  ].map(escapeCsv).join(','))
  return [INVENTORY_HEADER, ...rows].join('\r\n')
}

/** Export exactly the log rows currently visible (event-type filter applied by caller). */
export function buildRfidLogCsv(events: LifecycleEventMock[]): string {
  const rows = events.map((event) => [
    event.type,
    new Date(event.at).toLocaleString(),
    event.uid ?? '—',
    event.personId ?? '—',
    event.cardId ?? '—',
    event.zone ?? '—',
    event.result,
    event.description,
  ].map(escapeCsv).join(','))
  return [LOG_HEADER, ...rows].join('\r\n')
}
