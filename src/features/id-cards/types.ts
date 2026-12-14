/** Isolated, frontend-only mock domain for ID cards + RFID credentials. */
import type { CardDesign } from './design/types'

export type PersonType = 'student' | 'faculty' | 'staff'

export type TemplateAudience =
  | 'student_vehicles'
  | 'student_floral'
  | 'student_hero'
  | 'professional'
  | 'visitor'

export type OrderStatus = 'PENDING' | 'APPROVED' | 'GENERATED' | 'ISSUED' | 'CANCELLED'

export type CardStatus =
  | 'GENERATED'
  | 'ISSUED'
  | 'ACTIVE'
  | 'BLOCKED'
  | 'REPLACED'
  | 'RETIRED'

export type CredentialStatus =
  | 'IN_STOCK'
  | 'ASSIGNED'
  | 'BLOCKED'
  | 'BLACKLISTED'
  | 'RETIRED'

export interface InstitutionMock {
  id: string
  name: string
  logo: string
  address: string
  contact: string
  website: string
  tagline: string
  brandColor: string
  accentColor: string
  /** Optional phone shown in the flower_new_one header. */
  phone?: string
  /** [headerLeft, headerRight, qrMotto] — only the flower_new_one theme reads these. */
  mottos?: string[]
}

export interface PersonMock {
  id: string
  name: string
  type: PersonType
  /** Exact backend User.role; operations are enabled only when present. */
  backendRole?: string
  email?: string
  photo?: string
  rollNumber?: string
  className?: string
  section?: string
  branch?: string
  academicYear?: string
  dob?: string
  department?: string
  designation?: string
  /** Optional fields used only by the flower_new_one theme. */
  photoUrl?: string
  admissionNo?: string
  fatherName?: string
  village?: string
  phone?: string
  category?: string
  /** Data-driven design fields. Legacy themes never read these. */
  motherName?: string
  address?: string
  validUpto?: string
  bloodGroup?: string
  cardNumber?: string
}

export interface CardTemplateMock {
  id: string
  code: string
  name: string
  audience: TemplateAudience
  description: string
  fields: string[]
  frontStyle: string
  backStyle: string
  accent: string
  enabled: boolean
  version: number
  /** Present on data-driven templates; legacy themes leave this undefined. */
  design?: CardDesign | null
}

export interface CardOrderMock {
  id: string
  ref: string
  templateId: string
  personId: string
  personType: PersonType
  status: OrderStatus
  createdAt: string
  note?: string
}

export interface LogicalCardMock {
  id: string
  orderId: string
  personId: string
  personType: PersonType
  templateId: string
  verificationRef: string
  status: CardStatus
  generatedAt: string
  issuedAt?: string
  validUntil?: string
  artworkVersion: number
  replacedBy?: string
}

export interface RfidCredentialMock {
  uid: string
  cardType: string
  registeredAt: string
  status: CredentialStatus
  /** Raw backend state (IN_STOCK/ACTIVE/LOST/...) so the UI can offer legal transitions. */
  state?: string
  personId?: string
  cardId?: string
  assignedAt?: string
  note?: string
}

export interface RfidAssignmentMock {
  id: string
  uid: string
  cardId: string
  personId: string
  personType: PersonType
  status: 'ACTIVE' | 'RELEASED'
  assignedAt: string
  releasedAt?: string
}

export interface ZonePolicyMock {
  allowedPersonTypes: string[]
  requireActiveCard: boolean
  allowedFrom?: string
  allowedUntil?: string
  description: string
}

export interface AccessZoneMock {
  id: string
  name: string
  type: string
  enabled?: boolean
  policy: ZonePolicyMock}

export interface RfidReaderMock {
  id: string
  name: string
  zoneId: string
  status: 'ACTIVE' | 'DISABLED'
}

export type LifecycleEventType =
  | 'RFID_REGISTERED'
  | 'CARD_BOOKED'
  | 'CARD_APPROVED'
  | 'CARD_GENERATED'
  | 'CARD_ISSUED'
  | 'RFID_ASSIGNED'
  | 'RFID_ACTIVATED'
  | 'ACCESS_GRANTED'
  | 'ACCESS_DENIED'
  | 'CARD_BLOCKED'
  | 'CARD_BLACKLISTED'
  | 'CARD_REPLACED'
  | 'CARD_RETIRED'
  | 'READER_ENABLED'
  | 'READER_DISABLED'

export interface LifecycleEventMock {
  id: string
  type: LifecycleEventType
  at: string
  uid?: string
  personId?: string
  cardId?: string
  zone?: string
  result: 'SUCCESS' | 'DENIED' | 'INFO'
  description: string
}

export interface MockStore {
  version: number
  institution: InstitutionMock
  templates: CardTemplateMock[]
  people: PersonMock[]
  orders: CardOrderMock[]
  cards: LogicalCardMock[]
  inventory: RfidCredentialMock[]
  assignments: RfidAssignmentMock[]
  zones: AccessZoneMock[]
  readers: RfidReaderMock[]
  events: LifecycleEventMock[]
}

export interface AccessDecision {
  decision: 'ALLOW' | 'DENY'
  reason: string
  detail: string
  readerLabel?: string
  readerDeviceUid?: string
  zone?: string
  personId?: string
  cardId?: string
}
