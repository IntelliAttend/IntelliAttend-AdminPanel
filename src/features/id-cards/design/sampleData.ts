import type {
  CardTemplateMock, InstitutionMock, LogicalCardMock, PersonMock,
} from '../types'
import type { DesignFieldKey } from './types'

export const DESIGN_PREVIEW_INSTITUTION: InstitutionMock = {
  id: 'PREVIEW',
  name: 'Sankalp School',
  // Intentionally empty: the renderer falls back to the design's branding logo,
  // so the preview does not leak one template's crest into another.
  logo: '',
  address: 'Plot 12, Knowledge Park, Bengaluru 560103',
  contact: '+91 98765 43210',
  website: 'sankalpschool.edu.in',
  tagline: 'Learn | Explore | Grow | Belong',
  brandColor: '#0B2A5B',
  accentColor: '#F4B400',
}

export const DESIGN_PREVIEW_PERSON: PersonMock = {
  id: 'PREVIEW-STUDENT',
  name: 'Arjun Kumar',
  type: 'student',
  backendRole: 'student',
  email: 'arjun.kumar@example.com',
  rollNumber: '24BCE017',
  className: 'V',
  section: 'A',
  branch: 'Computer Science',
  academicYear: '2025-26',
  dob: '2015-01-12',
  validUpto: '2026-03',
  fatherName: 'Rajesh Kumar',
  motherName: 'Sunita Kumar',
  address: '12, MG Road, Indiranagar, Bengaluru 560038',
  phone: '98765 43210',
  bloodGroup: 'B+',
  category: 'General',
  village: 'Bengaluru',
  cardNumber: 'IA-2026-0001',
}

export const DESIGN_PREVIEW_CARD: LogicalCardMock = {
  id: 'PREVIEW-CARD',
  orderId: 'PREVIEW-ORDER',
  personId: DESIGN_PREVIEW_PERSON.id,
  personType: 'student',
  templateId: 'BLUEPRINT-PREVIEW',
  verificationRef: 'IA-PREVIEW-0001',
  status: 'ISSUED',
  generatedAt: '2026-11-27T00:00:00.000Z',
  artworkVersion: 1,
}

export const DESIGN_PREVIEW_TEMPLATE: CardTemplateMock = {
  id: 'BLUEPRINT-PREVIEW',
  code: 'PREVIEW',
  name: 'Preview',
  audience: 'student_hero',
  description: '',
  fields: ['name', 'rollNumber', 'className', 'section', 'photo', 'qr'],
  frontStyle: 'design',
  backStyle: 'design',
  accent: '#0B2A5B',
  enabled: true,
  version: 1,
}

export interface DesignPersona {
  id: string
  label: string
  hint: string
  person: PersonMock
}

const base = DESIGN_PREVIEW_PERSON

export const DESIGN_PERSONAS: DesignPersona[] = [
  {
    id: 'default',
    label: 'Sample student',
    hint: 'Typical values',
    person: base,
  },
  {
    id: 'long',
    label: 'Long name + address',
    hint: 'Overflow test',
    person: {
      ...base,
      name: 'Aditya Vardhan Suryanarayana Reddy',
      address: 'Flat 402, Sri Venkateswara Residency, 8th Cross, Jayanagar 4th Block, Bengaluru 560041, Karnataka',
      fatherName: 'Venkata Ramana Suryanarayana Reddy',
    },
  },
  {
    id: 'nophoto',
    label: 'No photo',
    hint: 'Missing image',
    person: { ...base, photo: undefined },
  },
  {
    id: 'minimal',
    label: 'Minimal record',
    hint: 'Optional fields empty',
    person: {
      ...base,
      fatherName: undefined,
      motherName: undefined,
      address: undefined,
      phone: undefined,
      bloodGroup: undefined,
      category: undefined,
      village: undefined,
    },
  },
  {
    id: 'staff',
    label: 'Faculty / staff',
    hint: 'Professional record',
    person: {
      ...base,
      id: 'PREVIEW-STAFF',
      name: 'Dr. Meera Krishnan',
      type: 'faculty',
      backendRole: 'faculty',
      rollNumber: undefined,
      className: undefined,
      section: undefined,
      department: 'Computer Science',
      designation: 'Associate Professor',
      cardNumber: 'IA-STAFF-0042',
    },
  },
]

export function formatDesignDate(value: string | undefined): string {
  if (!value) return ''
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (isoDate) {
    const date = new Date(Date.UTC(Number(isoDate[1]), Number(isoDate[2]) - 1, Number(isoDate[3])))
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('en-GB', {
        day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
      })
    }
  }
  const isoMonth = /^(\d{4})-(\d{2})$/.exec(value)
  if (isoMonth) {
    const date = new Date(Date.UTC(Number(isoMonth[1]), Number(isoMonth[2]) - 1, 1))
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('en-GB', {
        month: 'short', year: 'numeric', timeZone: 'UTC',
      })
    }
  }
  return value
}

export function resolveDesignField(
  field: DesignFieldKey,
  person: PersonMock,
  card: LogicalCardMock,
  institution: InstitutionMock,
  qrValue?: string,
): string {
  switch (field) {
    case 'name': return person.name ?? ''
    case 'rollNumber': return person.rollNumber ?? ''
    case 'className': return person.className ?? ''
    case 'section': return person.section ?? ''
    case 'branch': return person.branch ?? ''
    case 'academicYear': return person.academicYear ?? ''
    case 'department': return person.department ?? ''
    case 'designation': return person.designation ?? ''
    case 'admissionNo': return person.admissionNo ?? person.rollNumber ?? ''
    case 'fatherName': return person.fatherName ?? ''
    case 'motherName': return person.motherName ?? ''
    case 'address': return person.address ?? ''
    case 'phone': return person.phone ?? ''
    case 'dob': return formatDesignDate(person.dob)
    case 'validUpto': return formatDesignDate(person.validUpto ?? card.validUntil)
    case 'bloodGroup': return person.bloodGroup ?? ''
    case 'category': return person.category ?? ''
    case 'village': return person.village ?? ''
    case 'cardNumber': return person.cardNumber ?? card.verificationRef
    case 'institutionName': return institution.name ?? ''
    case 'institutionTagline': return institution.tagline ?? ''
    case 'institutionAddress': return institution.address ?? ''
    case 'institutionPhone': return institution.contact ?? ''
    case 'qr': return qrValue ?? card.verificationRef
    default: return ''
  }
}
