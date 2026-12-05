import type { CardDesign, DesignElement } from '../../id-cards/design/types.ts'
import { DESIGN_CANVAS, LANDSCAPE_CANVAS } from '../../id-cards/design/types.ts'

const ADVENTURE_FRONT = '/idcard-assets/adventure-front.png'
const ADVENTURE_BACK = '/idcard-assets/adventure-back.png'
const ADVENTURE_FRONT_LANDSCAPE = '/idcard-assets/adventure-front-landscape.png'
const ADVENTURE_BACK_LANDSCAPE = '/idcard-assets/adventure-back-landscape.png'

export const ADVENTURE_DESIGN: CardDesign = {
  schema: 2,
  canvas: DESIGN_CANVAS,
  orientation: 'PORTRAIT',
  meta: {
    category: 'SCHOOL',
    tags: ['Adventure', 'Modern', 'Creative', 'Student'],
    card_style: 'BOTH_SIDES',
    card_size: 'CR80',
    safe_margin_mm: 3,
    branding: {
      logo: '/idcard-assets/adventure-logo.png',
      tagline: 'Learn | Explore | Grow | Belong',
    },
  },
  typography: {
    font_family: 'Poppins',
    base_size: 12,
  },
  palette: {
    ink: '#0B2A5B',
    accent: '#F4B400',
    panel: '#FFFFFF',
    muted: '#475569',
  },
  sides: {
    front: {
      background: ADVENTURE_FRONT,
      backgroundFit: 'fill',
      elements: [
        {
          id: 'brand-logo',
          type: 'logo',
          x: 24, y: 36, w: 124, h: 118,
          fit: 'contain',
          z: 2,
        },
        {
          id: 'brand-name',
          type: 'field',
          field: 'institutionName', autoFit: true,
          x: 152, y: 76, w: 286, h: 42,
          fontSize: 28, fontWeight: 800, align: 'left',
          color: '#FFFFFF', fontFamily: 'Inter', uppercase: true,
          z: 3,
        },
        {
          id: 'brand-divider',
          type: 'shape',
          shape: 'rect',
          x: 152, y: 120, w: 280, h: 1.5,
          fill: '#D2E4FA',
          opacity: 0.85,
          z: 3,
        },
        {
          id: 'brand-tagline',
          type: 'field',
          field: 'institutionTagline',
          x: 152, y: 126, w: 286, h: 18,
          fontSize: 12, fontWeight: 500, align: 'left',
          color: '#D6E8FC', uppercase: true,
          z: 3,
        },
        {
          id: 'brand-quote',
          type: 'text',
          text: 'Bright\nMinds\nBrighter\nTomorrows',
          x: 426, y: 20, w: 120, h: 130,
          fontSize: 15, fontWeight: 500, align: 'left',
          fontFamily: 'Caveat', color: '#FFFFFF',
          wrap: true, rotation: -12,
          z: 3,
        },
        {
          id: 'photo',
          type: 'photo',
          x: 152, y: 179, w: 213, h: 247,
          fit: 'cover', radius: 16, borderColor: '#FFFFFF', borderWidth: 5,
          z: 2,
        },
        {
          id: 'name-bg',
          type: 'shape',
          shape: 'rect',
          x: 150, y: 430, w: 240, h: 48,
          fill: '#FFFFFF',
          z: 1,
        },
        {
          id: 'name',
          type: 'field',
          field: 'name', autoFit: true,
          x: 55, y: 432, w: 430, h: 38,
          fontSize: 30, fontWeight: 800, align: 'center',
          color: '#0B2A5B',
          z: 3,
        },
        {
          id: 'name-underline',
          type: 'shape',
          shape: 'rect',
          x: 210, y: 475, w: 120, h: 3,
          fill: '#1E5AA8',
          z: 3,
        },
        {
          id: 'details-bg',
          type: 'shape',
          shape: 'rect',
          x: 45, y: 490, w: 322, h: 148,
          fill: '#FFFFFF',
          z: 1,
        },
        {
          id: 'row-roll',
          type: 'field',
          field: 'rollNumber',
          label: 'Roll No.',
          labelWidth: 108,
          x: 55, y: 505, w: 300, h: 22,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#374151',
          z: 3,
        },
        {
          id: 'row-class',
          type: 'field',
          field: 'className',
          label: 'Class',
          labelWidth: 108,
          x: 55, y: 533, w: 300, h: 22,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#374151',
          z: 3,
        },
        {
          id: 'row-section',
          type: 'field',
          field: 'section',
          label: 'Section',
          labelWidth: 108,
          x: 55, y: 561, w: 300, h: 22,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#374151',
          z: 3,
        },
        {
          id: 'row-dob',
          type: 'field',
          field: 'dob',
          label: 'Date of Birth',
          labelWidth: 108,
          x: 55, y: 589, w: 300, h: 22,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#374151',
          z: 3,
        },
        {
          id: 'row-valid',
          type: 'field',
          field: 'validUpto',
          label: 'Valid Upto',
          labelWidth: 108,
          x: 55, y: 617, w: 300, h: 22,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#374151',
          z: 3,
        },
        {
          id: 'qr-bg',
          type: 'shape',
          shape: 'rect',
          x: 362, y: 487, w: 138, h: 160,
          fill: '#FFFFFF',
          z: 1,
        },
        {
          id: 'qr',
          type: 'qr',
          field: 'qr',
          x: 372, y: 495, w: 115, h: 115,
          z: 3,
        },
        {
          id: 'qr-caption',
          type: 'text',
          text: 'Scan for Verification',
          x: 355, y: 618, w: 150, h: 16,
          fontSize: 12, fontWeight: 500, align: 'center',
          color: '#334155',
          z: 3,
        },
      ],
    },
    back: {
      background: ADVENTURE_BACK,
      backgroundFit: 'fill',
      elements: [
        {
          id: 'back-logo',
          type: 'logo',
          x: 75, y: 32, w: 110, h: 128,
          fit: 'contain',
          z: 2,
        },
        {
          id: 'back-name',
          type: 'field',
          field: 'institutionName', autoFit: true,
          x: 196, y: 82, w: 216, h: 34,
          fontSize: 22, fontWeight: 800, align: 'left',
          color: '#123A6B', fontFamily: 'Inter', uppercase: true,
          z: 3,
        },
        {
          id: 'back-divider',
          type: 'shape',
          shape: 'rect',
          x: 196, y: 118, w: 210, h: 1.5,
          fill: '#1E4E8C',
          opacity: 0.6,
          z: 3,
        },
        {
          id: 'back-tagline',
          type: 'field',
          field: 'institutionTagline',
          x: 196, y: 124, w: 216, h: 16,
          fontSize: 10, fontWeight: 600, align: 'left',
          color: '#1E4E8C', uppercase: true,
          z: 3,
        },
        {
          id: 'back-quote',
          type: 'text',
          text: 'Good\nStudents\nBrighter\nHumans',
          x: 432, y: 44, w: 100, h: 124,
          fontSize: 14, fontWeight: 500, align: 'left',
          fontFamily: 'Caveat', color: '#123A6B',
          wrap: true, rotation: -10,
          z: 3,
        },
      ],
    },
  },
  field_policy: {
    name: { allowed: true, required: true },
    rollNumber: { allowed: true, required: true },
    className: { allowed: true, required: true },
    section: { allowed: true, required: false, default: true },
    dob: { allowed: true, required: false, default: true },
    validUpto: { allowed: true, required: false, default: true },
    qr: { allowed: true, required: false, default: true },
    fatherName: { allowed: true, required: false, default: false },
    address: { allowed: true, required: false, default: false },
  },
}

/**
 * Same Adventure artwork laid out on a real CR80 landscape card (860x540).
 * The reference image is only a visual guide — its 749x604 proportions are
 * deliberately not used; the canvas matches the physical 85.6 x 54 mm card.
 */
export const ADVENTURE_LANDSCAPE_DESIGN: CardDesign = {
  schema: 2,
  canvas: LANDSCAPE_CANVAS,
  orientation: 'LANDSCAPE',
  meta: {
    category: 'SCHOOL',
    tags: ['Adventure', 'Modern', 'Creative', 'Student', 'Landscape'],
    card_style: 'BOTH_SIDES',
    card_size: 'CR80',
    safe_margin_mm: 3,
    branding: {
      logo: '/idcard-assets/adventure-logo.png',
      tagline: 'Learn | Explore | Grow | Belong',
    },
  },
  typography: { font_family: 'Poppins', base_size: 12 },
  palette: {
    ink: '#0B2A5B',
    accent: '#F4B400',
    panel: '#FFFFFF',
    muted: '#475569',
  },
  sides: {
    front: {
      background: ADVENTURE_FRONT_LANDSCAPE,
      backgroundFit: 'fill',
      elements: [
        { id: 'brand-logo', type: 'logo', x: 34, y: 13, w: 155, h: 108, fit: 'contain', z: 2 },
        {
          id: 'brand-name', type: 'field', field: 'institutionName', autoFit: true,
          x: 195, y: 46, w: 400, h: 42,
          fontSize: 34, fontWeight: 800, align: 'left',
          color: '#FFFFFF', fontFamily: 'Inter', uppercase: true, z: 3,
        },
        {
          id: 'brand-divider', type: 'shape', shape: 'rect',
          x: 200, y: 90, w: 390, h: 2, fill: '#D2E4FA', opacity: 0.85, z: 3,
        },
        {
          id: 'brand-tagline', type: 'field', field: 'institutionTagline',
          x: 201, y: 96, w: 396, h: 18,
          fontSize: 13, fontWeight: 500, align: 'left',
          color: '#D6E8FC', uppercase: true, z: 3,
        },
        {
          id: 'brand-quote', type: 'text',
          text: 'Bright\nMinds\nBrighter\nTomorrows',
          x: 654, y: 14, w: 180, h: 130,
          fontSize: 17, fontWeight: 500, align: 'left',
          fontFamily: 'Caveat', color: '#FFFFFF',
          wrap: true, rotation: -10, z: 3,
        },
        {
          id: 'photo', type: 'photo',
          x: 46, y: 147, w: 224, h: 197,
          fit: 'cover', radius: 14, borderColor: '#FFFFFF', borderWidth: 4, z: 2,
        },
        {
          id: 'name', type: 'field', field: 'name', autoFit: true,
          x: 304, y: 160, w: 280, h: 38,
          fontSize: 26, fontWeight: 800, align: 'left', color: '#0B2A5B', z: 3,
        },
        { id: 'name-underline', type: 'shape', shape: 'rect', x: 304, y: 195, w: 255, h: 2, fill: '#1E5AA8', z: 3 },
        {
          id: 'row-roll', type: 'field', field: 'rollNumber', label: 'Roll No.', labelWidth: 130,
          x: 304, y: 219, w: 300, h: 24,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#374151', z: 3,
        },
        {
          id: 'row-class', type: 'field', field: 'className', label: 'Class', labelWidth: 130,
          x: 304, y: 250, w: 300, h: 24,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#374151', z: 3,
        },
        {
          id: 'row-section', type: 'field', field: 'section', label: 'Section', labelWidth: 130,
          x: 304, y: 281, w: 300, h: 24,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#374151', z: 3,
        },
        {
          id: 'row-dob', type: 'field', field: 'dob', label: 'Date of Birth', labelWidth: 130,
          x: 304, y: 312, w: 300, h: 24,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#374151', z: 3,
        },
        {
          id: 'row-valid', type: 'field', field: 'validUpto', label: 'Valid Upto', labelWidth: 130,
          x: 304, y: 338, w: 300, h: 24,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#374151', z: 3,
        },
        { id: 'qr-bg', type: 'shape', shape: 'rect', x: 625, y: 200, w: 180, h: 150, radius: 8, fill: '#FFFFFF', z: 1 },
        { id: 'qr', type: 'qr', field: 'qr', x: 645, y: 208, w: 140, h: 110, z: 3 },
        {
          id: 'qr-caption', type: 'text', text: 'Scan for Verification',
          x: 625, y: 325, w: 180, h: 16,
          fontSize: 12, fontWeight: 500, align: 'center', color: '#334155', z: 3,
        },
      ],
    },
    back: {
      background: ADVENTURE_BACK_LANDSCAPE,
      backgroundFit: 'fill',
      elements: [
        { id: 'back-logo', type: 'logo', x: 63, y: 18, w: 161, h: 103, fit: 'contain', z: 2 },
        {
          id: 'back-name', type: 'field', field: 'institutionName', autoFit: true,
          x: 230, y: 42, w: 310, h: 38,
          fontSize: 24, fontWeight: 800, align: 'left',
          color: '#123A6B', fontFamily: 'Inter', uppercase: true, z: 3,
        },
        { id: 'back-divider', type: 'shape', shape: 'rect', x: 230, y: 82, w: 304, h: 2, fill: '#1E4E8C', opacity: 0.6, z: 3 },
        {
          id: 'back-tagline', type: 'field', field: 'institutionTagline',
          x: 230, y: 87, w: 310, h: 16,
          fontSize: 11, fontWeight: 600, align: 'left',
          color: '#1E4E8C', uppercase: true, z: 3,
        },
        {
          id: 'back-quote', type: 'text',
          text: 'Good\nStudents\nBrighter\nHumans',
          x: 676, y: 14, w: 150, h: 115,
          fontSize: 14, fontWeight: 500, align: 'left',
          fontFamily: 'Caveat', color: '#123A6B',
          wrap: true, rotation: -10, z: 3,
        },
      ],
    },
  },
  field_policy: {
    name: { allowed: true, required: true },
    rollNumber: { allowed: true, required: true },
    className: { allowed: true, required: true },
    section: { allowed: true, required: false, default: true },
    dob: { allowed: true, required: false, default: true },
    validUpto: { allowed: true, required: false, default: true },
    qr: { allowed: true, required: false, default: true },
  },
}

export const BLANK_DESIGN: CardDesign = {
  schema: 2,
  canvas: DESIGN_CANVAS,
  orientation: 'PORTRAIT',
  meta: {
    category: 'SCHOOL',
    tags: ['Plain'],
    card_style: 'BOTH_SIDES',
    card_size: 'CR80',
    safe_margin_mm: 3,
  },
  typography: {
    font_family: 'Poppins',
    base_size: 12,
  },
  palette: {
    ink: '#0F172A',
    accent: '#0D9488',
    panel: '#FFFFFF',
    muted: '#64748B',
  },
  sides: {
    front: {
      backgroundFit: 'cover',
      elements: [
        {
          id: 'header',
          type: 'text',
          text: 'INSTITUTION NAME',
          x: 40, y: 42, w: 460, h: 34,
          fontSize: 24, fontWeight: 800, align: 'center',
          color: '#0F172A',
        },
        {
          id: 'photo',
          type: 'photo',
          x: 190, y: 120, w: 160, h: 190,
          fit: 'cover', radius: 14, borderColor: '#E2E8F0', borderWidth: 2,
        },
        {
          id: 'name',
          type: 'field',
          field: 'name', autoFit: true,
          x: 40, y: 340, w: 460, h: 44,
          fontSize: 30, fontWeight: 800, align: 'center',
          color: '#0F172A',
        },
        {
          id: 'roll',
          type: 'field',
          field: 'rollNumber',
          label: 'Roll No.',
          labelWidth: 120,
          x: 70, y: 410, w: 400, h: 26,
          fontSize: 20, fontWeight: 500, color: '#1F2937', labelColor: '#475569',
        },
        {
          id: 'class',
          type: 'field',
          field: 'className',
          label: 'Class',
          labelWidth: 120,
          x: 70, y: 446, w: 400, h: 26,
          fontSize: 20, fontWeight: 500, color: '#1F2937', labelColor: '#475569',
        },
        {
          id: 'section',
          type: 'field',
          field: 'section',
          label: 'Section',
          labelWidth: 120,
          x: 70, y: 482, w: 400, h: 26,
          fontSize: 20, fontWeight: 500, color: '#1F2937', labelColor: '#475569',
        },
        {
          id: 'qr',
          type: 'qr',
          field: 'qr',
          x: 200, y: 580, w: 140, h: 140,
        },
      ],
    },
    back: {
      elements: [
        {
          id: 'back-title',
          type: 'text',
          text: 'This card is the property of the institution.',
          x: 50, y: 380, w: 440, h: 60,
          fontSize: 18, fontWeight: 500, align: 'center',
          color: '#475569', wrap: true,
        },
      ],
    },
  },
  field_policy: {
    name: { allowed: true, required: true },
    rollNumber: { allowed: true, required: true },
    className: { allowed: true, required: false, default: true },
    section: { allowed: true, required: false, default: true },
    qr: { allowed: true, required: false, default: true },
  },
}

export interface DesignPreset {
  id: string
  code: string
  defaultName: string
  name: string
  description: string
  audience: string
  design: CardDesign
}

export const DESIGN_PRESETS: DesignPreset[] = [
  {
    id: 'adventure',
    code: 'ADVENTURE-01',
    defaultName: 'Adventure School Template',
    name: 'Adventure School — Portrait',
    description: 'Illustrated front and back, CR80 portrait (540 × 860).',
    audience: 'student_vehicles',
    design: ADVENTURE_DESIGN,
  },
  {
    id: 'adventure-landscape',
    code: 'ADVENTURE-L-01',
    defaultName: 'Adventure School Template — Landscape',
    name: 'Adventure School — Landscape',
    description: 'The same Adventure artwork on a real CR80 landscape card (860 × 540).',
    audience: 'student_vehicles',
    design: ADVENTURE_LANDSCAPE_DESIGN,
  },
  {
    id: 'plain',
    code: 'PLAIN-01',
    defaultName: 'Plain School Template',
    name: 'Plain / minimal',
    description: 'White card with photo, name, roll number, class, section and QR.',
    audience: 'student_floral',
    design: BLANK_DESIGN,
  },
]

export function findPreset(id: string | null | undefined): DesignPreset {
  return DESIGN_PRESETS.find((preset) => preset.id === id) ?? DESIGN_PRESETS[0]
}

export function cloneDesign(design: CardDesign): CardDesign {
  return JSON.parse(JSON.stringify(design)) as CardDesign
}

export function canvasForOrientation(orientation: CardDesign['orientation']): CardDesign['canvas'] {
  return orientation === 'LANDSCAPE' ? LANDSCAPE_CANVAS : DESIGN_CANVAS
}

/** Re-orient a design. Adventure swaps to its matching CR80 counterpart; any
 *  other design keeps its elements and is scaled onto the new canvas. */
export function designForOrientation(
  design: CardDesign, orientation: CardDesign['orientation'],
): CardDesign {
  const target = canvasForOrientation(orientation)
  if (design.orientation === orientation && design.canvas.width === target.width) return design

  const isAdventure = design.meta.tags.includes('Adventure')
    || Boolean(design.sides.front.background?.includes('adventure-'))
  if (isAdventure) {
    return cloneDesign(orientation === 'LANDSCAPE' ? ADVENTURE_LANDSCAPE_DESIGN : ADVENTURE_DESIGN)
  }

  const sx = target.width / design.canvas.width
  const sy = target.height / design.canvas.height
  const scale = Math.min(sx, sy)
  const scaleElement = (element: DesignElement): DesignElement => ({
    ...element,
    x: Math.round(element.x * sx),
    y: Math.round(element.y * sy),
    w: Math.round(element.w * sx),
    h: Math.round(element.h * sy),
    ...(element.fontSize ? { fontSize: Math.max(6, Math.round(element.fontSize * scale)) } : {}),
  })
  return {
    ...design,
    orientation,
    canvas: target,
    sides: {
      front: { ...design.sides.front, elements: design.sides.front.elements.map(scaleElement) },
      back: { ...design.sides.back, elements: design.sides.back.elements.map(scaleElement) },
    },
  }
}
