/** Isolated business logic. Pure functions over the mock store; no API calls. */
import { loadStore, updateStore } from './storage'
import type {
  AccessDecision,
  CardOrderMock,
  LifecycleEventType,
  LogicalCardMock,
  MockStore,
  PersonMock,
  PersonType,
} from './types'

const stamp = () => new Date().toISOString()
const random = (prefix: string) =>
  `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`

export function normaliseUid(raw: string): string {
  return raw.replace(/[^0-9a-fA-F]/g, '').toUpperCase()
}

/** Strict UID parse: hex only, with optional spaces/dashes/colons as separators. */
export function parseUid(raw: string): string | null {
  const cleaned = raw.replace(/[\s:-]/g, '')
  return /^[0-9a-fA-F]+$/.test(cleaned) ? cleaned.toUpperCase() : null
}

/** Handles normal (08:00–18:00) and overnight (22:00–06:00) windows. */
function withinAllowedWindow(at: Date, from?: string, until?: string): boolean {
  if (!from && !until) return true
  const clock = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
  if (from && until) {
    return from <= until ? clock >= from && clock <= until : clock >= from || clock <= until
  }
  return from ? clock >= from : clock <= until!
}

function addEvent(
  store: MockStore,
  type: LifecycleEventType,
  result: 'SUCCESS' | 'DENIED' | 'INFO',
  description: string,
  detail: Partial<{ uid: string; personId: string; cardId: string; zone: string }> = {},
): void {
  store.events.unshift({ id: random('EV'), type, at: stamp(), result, description, ...detail })
}

export interface BookInput {
  templateId: string
  personId: string
  personType: PersonType
  note?: string
  /** Real database person selected in the UI; persisted so downstream pages can resolve it. */
  person?: PersonMock
}

export interface Result<T> {
  ok: boolean
  message: string
  data?: T
}

const LIVE_ORDER_STATUSES: readonly string[] = ['PENDING', 'APPROVED', 'GENERATED', 'ISSUED']
const LIVE_CARD_STATUSES: readonly string[] = ['GENERATED', 'ISSUED', 'ACTIVE']

export interface ExistingCardRecord {
  kind: 'card' | 'order'
  id: string
  status: string
}

/** A person may have only one live card/order at a time. */
export function findExistingCardRecordInStore(store: MockStore, personId: string): ExistingCardRecord | null {
  const card = store.cards.find((c) => c.personId === personId && LIVE_CARD_STATUSES.includes(c.status))
  if (card) return { kind: 'card', id: card.id, status: card.status }
  const order = store.orders.find((o) => o.personId === personId && LIVE_ORDER_STATUSES.includes(o.status))
  if (order) return { kind: 'order', id: order.ref, status: order.status }
  return null
}

export function findExistingCardRecord(personId: string): ExistingCardRecord | null {
  return findExistingCardRecordInStore(loadStore(), personId)
}

function personLabel(person: PersonMock): string {
  return person.type === 'student'
    ? `Roll no ${person.rollNumber ?? person.id}`
    : `${person.type} ${person.rollNumber ?? person.id}`
}

export function duplicateMessage(person: PersonMock, existing: ExistingCardRecord): string {
  const label = personLabel(person)
  if (existing.kind === 'order') {
    const next = existing.status === 'PENDING'
      ? 'Approve and finish that order before booking a new card.'
      : 'Generate and issue that card before booking a new card.'
    return `${label} already has a card order ${existing.id} (${existing.status}). ${next}`
  }
  const next = existing.status === 'GENERATED' || existing.status === 'ISSUED'
    ? 'Issue and bind that card before booking a new one.'
    : 'Report it lost / blocked / retired before booking a new card.'
  return `${label} already has card ${existing.id} (${existing.status}). ${next}`
}

export function bookCard(input: BookInput): Result<CardOrderMock> {
  const store = loadStore()
  const template = store.templates.find((item) => item.id === input.templateId)
  const person = input.person ?? store.people.find((item) => item.id === input.personId)
  if (!template) return { ok: false, message: 'Choose a valid template.' }
  if (!person) return { ok: false, message: 'Select a person from the directory.' }
  if (person.type !== input.personType) return { ok: false, message: 'Person type does not match the selected person.' }
  if (!template.enabled) return { ok: false, message: 'This template is disabled.' }
  const expected = person.type === 'student' ? template.audience.startsWith('student_') : template.audience === 'professional'
  if (!expected) return { ok: false, message: 'This template is not available for the selected person type.' }
  const existing = findExistingCardRecord(input.personId)
  if (existing) return { ok: false, message: duplicateMessage(person, existing) }

  const order: CardOrderMock = {
    id: random('ORD'), ref: random('BK'), templateId: template.id,
    personId: person.id, personType: person.type,
    status: 'PENDING', createdAt: stamp(), note: input.note,
  }
  updateStore((draft) => {
    if (!draft.people.some((p) => p.id === person.id)) draft.people.unshift({ ...person })
    draft.orders.unshift(order)
    addEvent(draft, 'CARD_BOOKED', 'SUCCESS', `Order ${order.ref} booked for ${person.name}.`, { personId: person.id })
  })
  return { ok: true, message: `Booking confirmed: ${order.ref}`, data: order }
}

export function approveOrder(orderId: string): Result<CardOrderMock> {
  const order = loadStore().orders.find((item) => item.id === orderId)
  if (!order) return { ok: false, message: 'Order not found.' }
  if (order.status !== 'PENDING') return { ok: false, message: 'Only pending orders can be approved.' }
  updateStore((draft) => {
    const target = draft.orders.find((item) => item.id === orderId)
    if (target) target.status = 'APPROVED'
    addEvent(draft, 'CARD_APPROVED', 'SUCCESS', `Order ${order.ref} approved.`, {
      personId: order.personId,
    })
  })
  return { ok: true, message: 'Order approved.' }
}

export function generateCard(orderId: string, regenerate = false): Result<LogicalCardMock> {
  const store = loadStore()
  const order = store.orders.find((item) => item.id === orderId)
  if (!order) return { ok: false, message: 'Order not found.' }
  if (order.status === 'CANCELLED') return { ok: false, message: 'Cancelled orders cannot be generated.' }
  if (order.status === 'PENDING') return { ok: false, message: 'Approve the order before generating the card.' }
  const existing = store.cards.find((item) => item.orderId === orderId)
  if (existing && !regenerate) return { ok: true, message: 'Existing logical card reused — no duplicate created.', data: existing }

  let card!: LogicalCardMock
  updateStore((draft) => {
    if (existing) {
      const target = draft.cards.find((item) => item.id === existing.id)!
      target.artworkVersion += 1
      card = target
    } else {
      card = {
        id: random('CARD'), orderId: order.id, personId: order.personId,
        personType: order.personType, templateId: order.templateId,
        verificationRef: random('VR').replace(/[^A-Z0-9-]/g, '').slice(0, 18),
        status: 'GENERATED', generatedAt: stamp(), artworkVersion: 1,
      }
      draft.cards.unshift(card)
    }
    const targetOrder = draft.orders.find((item) => item.id === orderId)
    if (targetOrder) targetOrder.status = 'GENERATED'
    addEvent(draft, 'CARD_GENERATED', 'SUCCESS', `Card artwork generated for order ${order.ref}.`, {
      cardId: card.id, personId: order.personId,
    })
  })
  return { ok: true, message: regenerate ? 'Card artwork regenerated.' : 'Card generated.', data: card }
}

export function issueCard(cardId: string): Result<LogicalCardMock> {
  const store = loadStore()
  const card = store.cards.find((item) => item.id === cardId)
  if (!card) return { ok: false, message: 'Card not found.' }
  if (!['GENERATED', 'ISSUED'].includes(card.status)) return { ok: false, message: `Card cannot be issued from status ${card.status}.` }
  const order = store.orders.find((item) => item.id === card.orderId)
  if (!order) return { ok: false, message: 'Order not found.' }
  updateStore((draft) => {
    const target = draft.cards.find((item) => item.id === cardId)!
    target.status = 'ISSUED'
    target.issuedAt = target.issuedAt ?? stamp()
    const targetOrder = draft.orders.find((item) => item.id === order.id)
    if (targetOrder) targetOrder.status = 'ISSUED'
    addEvent(draft, 'CARD_ISSUED', 'SUCCESS', `Card ${target.id} issued.`, {
      cardId: target.id, personId: target.personId,
    })
  })
  return { ok: true, message: 'Card issued.' }
}

export function registerUid(uidRaw: string, cardType: string): Result<string> {
  const uid = parseUid(uidRaw)
  if (!uid || uid.length < 4 || uid.length > 32) return { ok: false, message: 'UID must be 4–32 hexadecimal characters (0–9, A–F).' }
  const store = loadStore()
  if (store.inventory.some((item) => item.uid === uid)) return { ok: false, message: 'UID already registered. Reuse is never permitted.' }
  updateStore((draft) => {
    draft.inventory.unshift({ uid, cardType, registeredAt: stamp(), status: 'IN_STOCK' })
    addEvent(draft, 'RFID_REGISTERED', 'SUCCESS', `RFID ${uid} registered to inventory.`, { uid })
  })
  return { ok: true, message: `RFID ${uid} registered.`, data: uid }
}

export function assignUid(input: { uid: string; cardId: string; personId: string }): Result<string> {
  const uid = parseUid(input.uid)
  if (!uid) return { ok: false, message: 'UID must contain only hexadecimal characters (0–9, A–F).' }
  const store = loadStore()
  const credential = store.inventory.find((item) => item.uid === uid)
  if (!credential) return { ok: false, message: 'UID is not present in local inventory.' }
  if (credential.status !== 'IN_STOCK') return { ok: false, message: `Credential status is ${credential.status}, not IN_STOCK.` }
  if (store.assignments.some((item) => item.uid === uid && item.status === 'ACTIVE')) return { ok: false, message: 'UID is already assigned to another person.' }
  const card = store.cards.find((item) => item.id === input.cardId)
  if (!card) return { ok: false, message: 'Logical card not found.' }
  if (card.personId !== input.personId) return { ok: false, message: 'Selected person does not match the logical card.' }
  if (card.status !== 'ISSUED' && card.status !== 'ACTIVE') return { ok: false, message: `Card must be issued (current status: ${card.status}).` }
  if (store.assignments.some((item) => item.cardId === card.id && item.status === 'ACTIVE')) return { ok: false, message: 'This logical card is already bound to a credential.' }

  updateStore((draft) => {
    const targetCredential = draft.inventory.find((item) => item.uid === uid)!
    targetCredential.status = 'ASSIGNED'
    targetCredential.personId = input.personId
    targetCredential.cardId = card.id
    targetCredential.assignedAt = stamp()
    draft.assignments.unshift({
      id: random('ASG'), uid, cardId: card.id, personId: input.personId,
      personType: card.personType, status: 'ACTIVE', assignedAt: stamp(),
    })
    const targetCard = draft.cards.find((item) => item.id === card.id)!
    targetCard.status = 'ACTIVE'
    addEvent(draft, 'RFID_ASSIGNED', 'SUCCESS', `UID ${uid} bound to card ${card.id}.`, {
      uid, cardId: card.id, personId: input.personId,
    })
    addEvent(draft, 'RFID_ACTIVATED', 'SUCCESS', `Credential ${uid} activated.`, {
      uid, cardId: card.id, personId: input.personId,
    })
  })
  return { ok: true, message: `UID ${uid} bound and activated.` }
}

export function changeCredentialStatus(uid: string, status: 'BLOCKED' | 'BLACKLISTED' | 'RETIRED', reason: string): Result<string> {
  const normalized = parseUid(uid)
  if (!normalized) return { ok: false, message: 'UID must contain only hexadecimal characters (0–9, A–F).' }
  const store = loadStore()
  const credential = store.inventory.find((item) => item.uid === normalized)
  if (!credential) return { ok: false, message: 'UID not found in inventory.' }
  if (['BLACKLISTED', 'RETIRED'].includes(credential.status)) {
    return { ok: false, message: `UID ${normalized} is ${credential.status} and cannot be changed.` }
  }
  updateStore((draft) => {
    const target = draft.inventory.find((item) => item.uid === normalized)!
    target.status = status
    target.note = reason
    const active = draft.assignments.find((item) => item.uid === normalized && item.status === 'ACTIVE')
    if (active) {
      active.status = 'RELEASED'
      active.releasedAt = stamp()
      const card = draft.cards.find((item) => item.id === active.cardId)
      if (card) card.status = status === 'RETIRED' ? 'RETIRED' : 'BLOCKED'
    }
    const eventType: LifecycleEventType = status === 'RETIRED' ? 'CARD_RETIRED'
      : status === 'BLACKLISTED' ? 'CARD_BLACKLISTED' : 'CARD_BLOCKED'
    addEvent(draft, eventType, 'SUCCESS',
      `UID ${normalized} set to ${status}: ${reason}`,
      { uid: normalized, personId: credential.personId, cardId: credential.cardId })
  })
  return { ok: true, message: `UID ${normalized} is now ${status}.` }
}

export function reportLost(cardId: string, reason: string): Result<LogicalCardMock> {
  const store = loadStore()
  const card = store.cards.find((item) => item.id === cardId)
  if (!card) return { ok: false, message: 'Card not found.' }
  if (['REPLACED', 'RETIRED', 'BLOCKED'].includes(card.status)) return { ok: false, message: 'This card has already been blocked or replaced.' }
  const credential = store.inventory.find((item) => item.cardId === card.id)
  const blacklistOld = Boolean(credential && !['BLACKLISTED', 'RETIRED'].includes(credential.status))
  let replacement!: LogicalCardMock

  updateStore((draft) => {
    const oldCard = draft.cards.find((item) => item.id === card.id)!
    oldCard.status = 'BLOCKED'
    const oldCredential = credential ? draft.inventory.find((item) => item.uid === credential.uid) : undefined
    if (oldCredential && blacklistOld) {
      oldCredential.status = 'BLACKLISTED'
      oldCredential.note = reason
    }
    const assignment = draft.assignments.find((item) => item.cardId === card.id && item.status === 'ACTIVE')
    if (assignment) {
      assignment.status = 'RELEASED'
      assignment.releasedAt = stamp()
    }
    addEvent(draft, 'CARD_BLOCKED', 'SUCCESS', `Lost/damaged card blocked: ${reason}`, {
      cardId: card.id, personId: card.personId, uid: oldCredential?.uid,
    })

    const replacementOrder: CardOrderMock = {
      id: random('ORD'), ref: random('BK'), templateId: card.templateId,
      personId: card.personId, personType: card.personType,
      status: 'GENERATED', createdAt: stamp(), note: `Replacement for ${card.id}`,
    }
    draft.orders.unshift(replacementOrder)
    replacement = {
      id: random('CARD'), orderId: replacementOrder.id, personId: card.personId,
      personType: card.personType, templateId: card.templateId,
      verificationRef: random('VR').replace(/[^A-Z0-9-]/g, '').slice(0, 18),
      status: 'ISSUED', generatedAt: stamp(), issuedAt: stamp(),
      artworkVersion: 1,
    }
    draft.cards.unshift(replacement)
    oldCard.replacedBy = replacement.id
    addEvent(draft, 'CARD_REPLACED', 'SUCCESS', `Replacement card ${replacement.id} created.`, {
      cardId: replacement.id, personId: card.personId,
    })
  })
  return { ok: true, message: blacklistOld ? 'Old card blocked, UID blacklisted, replacement created.' : 'Old card blocked, replacement created.', data: replacement }
}

export function simulateScan(zoneId: string, uidRaw: string, at = new Date()): AccessDecision {
  const uid = normaliseUid(uidRaw)
  const store = loadStore()
  const zone = store.zones.find((item) => item.id === zoneId)
  const reader = store.readers.find((item) => item.zoneId === zoneId)

  const deny = (reason: string, detail: string): AccessDecision => {
    updateStore((draft) => {
      addEvent(draft, 'ACCESS_DENIED', 'DENIED', detail, { uid, zone: zone?.name })
    })
    return { decision: 'DENY', reason, detail, zone: zone?.name }
  }

  if (!zone || reader?.status !== 'ACTIVE') return deny('ZONE_DISABLED', 'Zone or reader is not active.')
  if (!parseUid(uidRaw)) return deny('INVALID_UID', 'UID must be hexadecimal (0–9, A–F).')
  const credential = store.inventory.find((item) => item.uid === uid)
  if (!credential) return deny('UID_NOT_REGISTERED', 'UID is not in local inventory.')
  if (credential.status === 'BLACKLISTED') return deny('UID_BLACKLISTED', 'UID is blacklisted and can never be reused.')
  if (credential.status === 'BLOCKED') return deny('UID_BLOCKED', 'Credential has been blocked.')
  if (credential.status === 'RETIRED') return deny('UID_RETIRED', 'Credential has been retired.')
  const assignment = store.assignments.find((item) => item.uid === uid && item.status === 'ACTIVE')
  if (!assignment) return deny('NOT_ASSIGNED', 'UID is not bound to a person.')
  const card = store.cards.find((item) => item.id === assignment.cardId)
  if (!card) return deny('CARD_NOT_FOUND', 'Linked logical card is missing.')
  if (credential.cardId && credential.cardId !== card.id) return deny('CREDENTIAL_CARD_MISMATCH', 'Credential is linked to a different card.')
  if (credential.personId && credential.personId !== assignment.personId) return deny('CREDENTIAL_PERSON_MISMATCH', 'Credential is linked to a different person.')
  if (zone.policy.requireActiveCard && card.status !== 'ACTIVE') return deny('CARD_NOT_ACTIVE', `Logical card status is ${card.status}.`)
  if (!zone.policy.allowedPersonTypes.includes(assignment.personType)) return deny('PERSON_TYPE_NOT_ALLOWED', `${assignment.personType} is not allowed in ${zone.name}.`)
  if (!withinAllowedWindow(at, zone.policy.allowedFrom, zone.policy.allowedUntil)) {
    return deny('OUTSIDE_TIME_WINDOW', `${zone.name} allows access between ${zone.policy.allowedFrom ?? 'any'} and ${zone.policy.allowedUntil ?? 'any'}.`)
  }

  const detail = `Access granted at ${zone.name} for ${assignment.personId}.`
  updateStore((draft) => {
    addEvent(draft, 'ACCESS_GRANTED', 'SUCCESS', detail, {
      uid, zone: zone.name, personId: assignment.personId, cardId: card.id,
    })
  })
  return { decision: 'ALLOW', reason: 'ACTIVE_CARD', detail, zone: zone.name, personId: assignment.personId, cardId: card.id }
}

export function setReaderStatus(readerId: string, status: 'ACTIVE' | 'DISABLED'): Result<string> {
  const store = loadStore()
  const reader = store.readers.find((item) => item.id === readerId)
  if (!reader) return { ok: false, message: 'Reader not found.' }
  updateStore((draft) => {
    const target = draft.readers.find((item) => item.id === readerId)!
    target.status = status
    addEvent(
      draft,
      status === 'ACTIVE' ? 'READER_ENABLED' : 'READER_DISABLED',
      'INFO',
      `Reader ${target.name} ${status.toLowerCase()}.`,
      { zone: draft.zones.find((zone) => zone.id === target.zoneId)?.name },
    )
  })
  return { ok: true, message: `Reader ${reader.name} is now ${status}.` }
}

export function findPerson(id: string): PersonMock | undefined {
  return loadStore().people.find((item) => item.id === id)
}
