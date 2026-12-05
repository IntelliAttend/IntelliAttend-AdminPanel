/** Data-driven ID-card design document.
 *
 * A design is plain JSON stored on the template/version. The same document is
 * rendered by the Super Admin designer, the institution preview and the print
 * export, so coordinates are always in the design canvas space (not screen
 * pixels). Existing hardcoded themes never set `design` and keep their legacy
 * renderers.
 */

export type DesignSide = 'front' | 'back'

export type DesignElementType =
  | 'text'
  | 'field'
  | 'photo'
  | 'qr'
  | 'image'
  | 'logo'
  | 'shape'

export type DesignFieldKey =
  | 'name'
  | 'rollNumber'
  | 'className'
  | 'section'
  | 'branch'
  | 'academicYear'
  | 'department'
  | 'designation'
  | 'admissionNo'
  | 'fatherName'
  | 'motherName'
  | 'address'
  | 'phone'
  | 'dob'
  | 'validUpto'
  | 'bloodGroup'
  | 'category'
  | 'village'
  | 'cardNumber'
  | 'institutionName'
  | 'institutionTagline'
  | 'institutionAddress'
  | 'institutionPhone'
  | 'qr'

export type DesignTextAlign = 'left' | 'center' | 'right'
export type DesignVerticalAlign = 'top' | 'middle' | 'bottom'
export type DesignObjectFit = 'cover' | 'contain' | 'fill'

export interface DesignElement {
  id: string
  type: DesignElementType
  /** Position and size in design-canvas units. */
  x: number
  y: number
  w: number
  h: number
  rotation?: number
  z?: number
  visible?: boolean
  locked?: boolean
  opacity?: number

  /** text / field */
  text?: string
  field?: DesignFieldKey
  /**
   * Field elements resolve live data by default. Set to false to show the
   * static `text` instead (useful for previewing a specific school name).
   */
  dynamic?: boolean
  /** Shrink long text so it fits the element box instead of being clipped. */
  autoFit?: boolean
  label?: string
  /** Width reserved for the label when `label` is set, in design units. */
  labelWidth?: number
  fontSize?: number
  fontWeight?: number
  fontFamily?: string
  color?: string
  labelColor?: string
  align?: DesignTextAlign
  verticalAlign?: DesignVerticalAlign
  lineHeight?: number
  letterSpacing?: number
  uppercase?: boolean
  prefix?: string
  suffix?: string
  /** Allow the value to wrap onto multiple lines (e.g. an address). */
  wrap?: boolean
  /** Date fields are formatted by the renderer. */
  format?: 'text' | 'date' | 'uppercase'

  /** shape */
  shape?: 'rect' | 'roundedRect' | 'ellipse'
  fill?: string
  stroke?: string
  strokeWidth?: number
  radius?: number

  /** image / photo / qr */
  asset?: string
  fit?: DesignObjectFit
  borderColor?: string
  borderWidth?: number
}

export interface DesignSideDocument {
  background?: string
  backgroundFit?: DesignObjectFit
  elements: DesignElement[]
}

export interface DesignMeta {
  category: 'SCHOOL' | 'COLLEGE' | 'BOTH'
  tags: string[]
  card_style: 'FRONT' | 'BOTH_SIDES'
  card_size: string
  safe_margin_mm: number
  /** Template-level brand defaults; institution data overrides these. */
  branding?: {
    logo?: string
    tagline?: string
  }
}

export interface DesignTypography {
  font_family: string
  base_size: number
}

export interface DesignPalette {
  ink: string
  accent: string
  panel: string
  muted: string
}

export interface FieldPolicy {
  allowed?: boolean
  required?: boolean
  default?: boolean
}

export interface CardDesign {
  schema: 2
  canvas: {
    width: number
    height: number
    unit: 'px'
  }
  orientation: 'PORTRAIT' | 'LANDSCAPE'
  meta: DesignMeta
  typography: DesignTypography
  palette: DesignPalette
  sides: Record<DesignSide, DesignSideDocument>
  field_policy: Partial<Record<DesignFieldKey, FieldPolicy>>
}

export const DESIGN_CANVAS = { width: 540, height: 860, unit: 'px' as const }

/** Landscape counterpart of DESIGN_CANVAS — the same CR80 card, rotated. */
export const LANDSCAPE_CANVAS = { width: 860, height: 540, unit: 'px' as const }

export const DESIGN_FIELD_LABELS: Record<DesignFieldKey, string> = {
  name: 'Student name',
  rollNumber: 'Roll number',
  className: 'Class / year',
  section: 'Section',
  branch: 'Branch / department',
  academicYear: 'Academic year',
  department: 'Department',
  designation: 'Designation',
  admissionNo: 'Admission number',
  fatherName: "Father's name",
  motherName: "Mother's name",
  address: 'Address',
  phone: 'Phone',
  dob: 'Date of birth',
  validUpto: 'Valid upto',
  bloodGroup: 'Blood group',
  category: 'Category',
  village: 'Village',
  cardNumber: 'Card number',
  institutionName: 'Institution name',
  institutionTagline: 'Institution tagline',
  institutionAddress: 'Institution address',
  institutionPhone: 'Institution phone',
  qr: 'QR code',
}

export const DESIGN_FIELD_KEYS = Object.keys(DESIGN_FIELD_LABELS) as DesignFieldKey[]

export function isCardDesign(value: unknown): value is CardDesign {
  if (!value || typeof value !== 'object') return false
  const design = value as Partial<CardDesign>
  return (
    design.schema === 2 &&
    Boolean(design.canvas) &&
    Boolean(design.sides?.front?.elements) &&
    Boolean(design.sides?.back?.elements)
  )
}
