/** Seed data for the isolated mock feature. No backend calls, no DB reads. */
import crest from '@assets/college_crest.png'
import type {
  AccessZoneMock,
  CardTemplateMock,
  InstitutionMock,
  MockStore,
  PersonMock,
  RfidCredentialMock,
  RfidReaderMock,
} from './types'

export const STORE_VERSION = 1

const institution: InstitutionMock = {
  id: 'DEMO-MRCET',
  name: 'MRCET',
  logo: crest,
  address: 'Department of Artificial Intelligence & Machine Learning, Hyderabad',
  contact: '+91 40 0000 0000 | office@mrcet.edu.in',
  phone: '+91 40 0000 0000',
  website: 'www.mrcet.edu.in',
  tagline: 'Learning Today, Leading Tomorrow',
  brandColor: '#0f766e',
  accentColor: '#115e59',
  // flower_new_one only — the other themes ignore these.
  mottos: [
    'Good Students Brighter Tomorrows',
    'Learn Explore Grow Belong',
    'Same School Bigger Possibilities',
  ],
}

const templates: CardTemplateMock[] = [
  {
    id: 'tpl-cars',
    code: 'CARS-01',
    name: 'Cars & Bikes Student ID',
    audience: 'student_vehicles',
    description: 'Sporty theme with automotive line art and a bold blue accent.',
    fields: ['name', 'rollNumber', 'className', 'section', 'branch', 'academicYear', 'photo', 'qr'],
    frontStyle: 'speed',
    backStyle: 'speed',
    accent: '#1d4ed8',
    enabled: true,
    version: 1,
  },
  {
    id: 'tpl-flower',
    code: 'FLOWER-01',
    name: 'Modern Flower Student ID',
    audience: 'student_floral',
    description: 'Soft floral illustration with a fresh teal palette.',
    fields: ['name', 'rollNumber', 'className', 'section', 'branch', 'academicYear', 'photo', 'qr'],
    frontStyle: 'floral',
    backStyle: 'floral',
    accent: '#0f766e',
    enabled: true,
    version: 1,
  },
  {
    id: 'tpl-hero',
    code: 'HERO-01',
    name: 'Superhero Student ID',
    audience: 'student_hero',
    description: 'Energetic comic-style burst for students who love a hero theme.',
    fields: ['name', 'rollNumber', 'className', 'section', 'branch', 'academicYear', 'photo', 'qr'],
    frontStyle: 'hero',
    backStyle: 'hero',
    accent: '#b91c1c',
    enabled: true,
    version: 1,
  },
  {
    id: 'tpl-flower-new-one',
    code: 'flower_new_one',
    name: 'Flower New One',
    audience: 'student_floral',
    description: 'Pink floral school ID with a real photo, slot punch and a four-value wave footer.',
    fields: ['name', 'admissionNo', 'className', 'fatherName', 'village', 'phone', 'category', 'photo', 'qr'],
    frontStyle: 'flower_new_one',
    backStyle: 'flower_new_one',
    accent: '#EC5F93',
    enabled: true,
    version: 1,
  },
  {
    id: 'tpl-pro',
    code: 'PRO-01',
    name: 'Professional Staff ID',
    audience: 'professional',
    description: 'Clean, formal layout for faculty and other staff members.',
    fields: ['name', 'department', 'designation', 'photo', 'qr'],
    frontStyle: 'professional',
    backStyle: 'professional',
    accent: '#1f2937',
    enabled: true,
    version: 1,
  },
]

const people: PersonMock[] = [
  { id: 'STU-001', name: 'K AJAY KUMAR', type: 'student', rollNumber: '22N31A6683', admissionNo: '22N31A6683', className: 'B.Tech', section: 'CSE_AIML_3A', branch: 'Artificial Intelligence & Machine Learning', academicYear: '2026-27', dob: '2004-08-12', fatherName: 'K. Ramesh Kumar', village: 'Guntur', phone: '+91 98765 43210', category: 'OBC' },
  { id: 'STU-002', name: 'A SNEHITHA', type: 'student', rollNumber: '23N31A6601', className: 'B.Tech', section: 'CSE_AIML_4A', branch: 'Artificial Intelligence & Machine Learning', academicYear: '2026-27', dob: '2005-01-24' },
  { id: 'STU-003', name: 'ADARI SAMUEL PRASAD', type: 'student', rollNumber: '23N31A6602', className: 'B.Tech', section: 'CSE_AIML_4A', branch: 'Artificial Intelligence & Machine Learning', academicYear: '2026-27', dob: '2005-03-09' },
  { id: 'STU-004', name: 'ADDAGADA DINESH', type: 'student', rollNumber: '23N31A6603', className: 'B.Tech', section: 'CSE_AIML_4A', branch: 'Artificial Intelligence & Machine Learning', academicYear: '2026-27', dob: '2004-11-18' },
  { id: 'FAC-001', name: 'A. Bichamma', type: 'faculty', department: 'Artificial Intelligence & Machine Learning', designation: 'Assistant Professor' },
  { id: 'FAC-002', name: 'P. Swathi', type: 'faculty', department: 'Artificial Intelligence & Machine Learning', designation: 'Assistant Professor' },
  { id: 'FAC-003', name: 'M. Sai Krishna Murthy', type: 'faculty', department: 'Artificial Intelligence & Machine Learning', designation: 'Associate Professor' },
  { id: 'STF-001', name: 'R. Mahesh', type: 'staff', department: 'Campus Security', designation: 'Watchman' },
]

const zones: AccessZoneMock[] = [
  { id: 'zone-gate', name: 'Main Gate', type: 'GATE', policy: { allowedPersonTypes: ['student', 'faculty', 'staff'], requireActiveCard: true, description: 'All valid card holders may enter.' } },
  { id: 'zone-class', name: 'Classroom', type: 'CLASSROOM', policy: { allowedPersonTypes: ['student', 'faculty'], requireActiveCard: true, description: 'Students and faculty only.' } },
  { id: 'zone-library', name: 'Library', type: 'LIBRARY', policy: { allowedPersonTypes: ['student', 'faculty'], requireActiveCard: true, allowedFrom: '07:00', allowedUntil: '22:00', description: 'Students and faculty, 07:00–22:00.' } },
  { id: 'zone-lab', name: 'Laboratory', type: 'LAB', policy: { allowedPersonTypes: ['student', 'faculty'], requireActiveCard: true, allowedFrom: '08:00', allowedUntil: '18:00', description: 'Lab access during working hours.' } },
  { id: 'zone-bus', name: 'School Bus', type: 'TRANSPORT', policy: { allowedPersonTypes: ['student', 'faculty', 'staff'], requireActiveCard: true, description: 'Transport access for the whole campus.' } },
  { id: 'zone-entrance', name: 'College Entrance', type: 'ENTRANCE', policy: { allowedPersonTypes: ['student', 'faculty', 'staff'], requireActiveCard: true, description: 'Main academic block entrance.' } },
]

const readers: RfidReaderMock[] = zones.map((zone, index) => ({
  id: `reader-${index + 1}`,
  name: `${zone.name} Reader`,
  zoneId: zone.id,
  status: 'ACTIVE',
}))

const inventory: RfidCredentialMock[] = [
  { uid: 'A1B2C301', cardType: 'MIFARE 1K', registeredAt: '2026-11-20T09:10:00.000Z', status: 'IN_STOCK' },
  { uid: 'A1B2C302', cardType: 'MIFARE 1K', registeredAt: '2026-11-20T09:12:00.000Z', status: 'IN_STOCK' },
  { uid: 'A1B2C303', cardType: 'MIFARE 1K', registeredAt: '2026-11-20T09:14:00.000Z', status: 'IN_STOCK' },
  { uid: 'A1B2C304', cardType: 'DESFire', registeredAt: '2026-11-20T09:16:00.000Z', status: 'IN_STOCK' },
  { uid: 'A1B2C305', cardType: 'MIFARE 1K', registeredAt: '2026-11-20T09:18:00.000Z', status: 'BLACKLISTED', note: 'Reported lost in an earlier demo run' },
  { uid: 'A1B2C306', cardType: 'MIFARE 1K', registeredAt: '2026-11-20T09:20:00.000Z', status: 'RETIRED', note: 'Damaged card' },
]

export function createSeedStore(): MockStore {
  return {
    version: STORE_VERSION,
    institution: { ...institution },
    templates: templates.map((template) => ({ ...template, fields: [...template.fields] })),
    people: people.map((person) => ({ ...person })),
    orders: [],
    cards: [],
    inventory: inventory.map((item) => ({ ...item })),
    assignments: [],
    zones: zones.map((zone) => ({ ...zone, policy: { ...zone.policy, allowedPersonTypes: [...zone.policy.allowedPersonTypes] } })),
    readers: readers.map((reader) => ({ ...reader })),
    events: [],
  }
}
