import type { CardDesign, DesignElement } from '../../id-cards/design/types.ts'
import { DESIGN_CANVAS, LANDSCAPE_CANVAS } from '../../id-cards/design/types.ts'

const ADVENTURE_FRONT = '/idcard-assets/adventure-front.png'
const ADVENTURE_BACK = '/idcard-assets/adventure-back.png'
const ADVENTURE_FRONT_LANDSCAPE = '/idcard-assets/adventure-front-landscape.png'
const ADVENTURE_BACK_LANDSCAPE = '/idcard-assets/adventure-back-landscape.png'

const SPORTS_FRONT = '/idcard-assets/sports-champion-front.png'
const SPORTS_BACK = '/idcard-assets/sports-champion-back.png'
const SPORTS_FRONT_LANDSCAPE = '/idcard-assets/sports-champion-front-landscape.png'
const SPORTS_BACK_LANDSCAPE = '/idcard-assets/sports-champion-back-landscape.png'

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

/** Sports Champion — illustrated sports theme, CR80 portrait. */
export const SPORTS_CHAMPION_DESIGN: CardDesign = {
  schema: 2,
  canvas: DESIGN_CANVAS,
  orientation: 'PORTRAIT',
  meta: {
    category: 'SCHOOL',
    tags: ['Sports Champion', 'Sports', 'Student', 'Illustrated'],
    card_style: 'BOTH_SIDES',
    card_size: 'CR80',
    safe_margin_mm: 3,
    branding: { tagline: 'Learn | Explore | Grow | Belong' },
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
      background: SPORTS_FRONT,
      backgroundFit: 'fill',
      elements: [
        { id: 'info-mask', type: 'shape', shape: 'rect', x: 42, y: 415, w: 362, h: 212, fill: '#FFFFFF', z: 1 },
        {
          id: 'photo', type: 'photo',
          x: 158, y: 140, w: 222, h: 265,
          fit: 'cover', radius: 16, borderColor: '#FFFFFF', borderWidth: 4, z: 2,
        },
        {
          id: 'name', type: 'field', field: 'name', autoFit: true,
          x: 172, y: 422, w: 222, h: 40,
          fontSize: 30, fontWeight: 800, align: 'left',
          color: '#1E3A8A', uppercase: true, z: 3,
        },
        { id: 'name-underline', type: 'shape', shape: 'rect', x: 172, y: 462, w: 218, h: 3, fill: '#F4B400', z: 3 },
        {
          id: 'row-roll', type: 'field', field: 'rollNumber', label: 'Roll No.', labelWidth: 140,
          x: 50, y: 487, w: 330, h: 24,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-class', type: 'field', field: 'className', label: 'Class', labelWidth: 140,
          x: 50, y: 515, w: 330, h: 24,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-section', type: 'field', field: 'section', label: 'Section', labelWidth: 140,
          x: 50, y: 543, w: 330, h: 24,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-dob', type: 'field', field: 'dob', label: 'Date of Birth', labelWidth: 140,
          x: 50, y: 571, w: 330, h: 24,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-valid', type: 'field', field: 'validUpto', label: 'Valid Upto', labelWidth: 140,
          x: 50, y: 599, w: 330, h: 24,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        { id: 'qr-bg', type: 'shape', shape: 'rect', x: 378, y: 468, w: 138, h: 158, fill: '#FFFFFF', z: 2 },
        { id: 'qr', type: 'qr', field: 'qr', x: 392, y: 480, w: 108, h: 108, z: 3 },
        {
          id: 'qr-caption', type: 'text', text: 'Scan for Verification',
          x: 378, y: 605, w: 130, h: 16,
          fontSize: 11, fontWeight: 500, align: 'center', color: '#334155', z: 3,
        },
      ],
    },
    back: {
      background: SPORTS_BACK,
      backgroundFit: 'fill',
      elements: [],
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

/** Sports Champion — illustrated sports theme, CR80 landscape. */
export const SPORTS_CHAMPION_LANDSCAPE_DESIGN: CardDesign = {
  schema: 2,
  canvas: LANDSCAPE_CANVAS,
  orientation: 'LANDSCAPE',
  meta: {
    category: 'SCHOOL',
    tags: ['Sports Champion', 'Sports', 'Student', 'Illustrated', 'Landscape'],
    card_style: 'BOTH_SIDES',
    card_size: 'CR80',
    safe_margin_mm: 3,
    branding: { tagline: 'Learn | Explore | Grow | Belong' },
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
      background: SPORTS_FRONT_LANDSCAPE,
      backgroundFit: 'fill',
      elements: [
        { id: 'info-mask', type: 'shape', shape: 'rect', x: 335, y: 145, w: 330, h: 223, fill: '#FFFFFF', z: 1 },
        {
          id: 'photo', type: 'photo',
          x: 45, y: 138, w: 258, h: 212,
          fit: 'cover', radius: 14, borderColor: '#FFFFFF', borderWidth: 4, z: 2,
        },
        {
          id: 'name', type: 'field', field: 'name', autoFit: true,
          x: 350, y: 158, w: 280, h: 38,
          fontSize: 26, fontWeight: 800, align: 'left',
          color: '#1E3A8A', uppercase: true, z: 3,
        },
        { id: 'name-underline', type: 'shape', shape: 'rect', x: 350, y: 200, w: 268, h: 3, fill: '#F4B400', z: 3 },
        {
          id: 'row-roll', type: 'field', field: 'rollNumber', label: 'Roll No.', labelWidth: 155,
          x: 350, y: 216, w: 320, h: 26,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-class', type: 'field', field: 'className', label: 'Class', labelWidth: 155,
          x: 350, y: 246, w: 320, h: 26,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-section', type: 'field', field: 'section', label: 'Section', labelWidth: 155,
          x: 350, y: 276, w: 320, h: 26,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-dob', type: 'field', field: 'dob', label: 'Date of Birth', labelWidth: 155,
          x: 350, y: 306, w: 320, h: 26,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-valid', type: 'field', field: 'validUpto', label: 'Valid Upto', labelWidth: 155,
          x: 350, y: 336, w: 320, h: 26,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        { id: 'qr-bg', type: 'shape', shape: 'rect', x: 655, y: 185, w: 192, h: 182, fill: '#FFFFFF', z: 2 },
        { id: 'qr', type: 'qr', field: 'qr', x: 696, y: 200, w: 128, h: 128, z: 3 },
        {
          id: 'qr-caption', type: 'text', text: 'Scan for Verification',
          x: 680, y: 346, w: 160, h: 16,
          fontSize: 11, fontWeight: 500, align: 'center', color: '#334155', z: 3,
        },
      ],
    },
    back: {
      background: SPORTS_BACK_LANDSCAPE,
      backgroundFit: 'fill',
      elements: [],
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

/**
 * Sports Champion Clean — same illustrated artwork, but every variable area is
 * covered by an editable placeholder (logo badge, school name, photo, details,
 * QR, building sign, motto). The original Sports Champion design above is left
 * untouched so this variant can be deleted cleanly.
 */
export const SPORTS_CHAMPION_CLEAN_DESIGN: CardDesign = {
  schema: 2,
  canvas: DESIGN_CANVAS,
  orientation: 'PORTRAIT',
  meta: {
    category: 'SCHOOL',
    tags: ['Sports Champion Clean', 'Sports', 'Student', 'Editable'],
    card_style: 'BOTH_SIDES',
    card_size: 'CR80',
    safe_margin_mm: 3,
    branding: { tagline: 'Learn | Explore | Grow | Belong' },
  },
  typography: { font_family: 'Inter', base_size: 12 },
  palette: {
    ink: '#0B2A5B',
    accent: '#F4B400',
    panel: '#FFFFFF',
    muted: '#475569',
  },
  sides: {
    front: {
      background: SPORTS_FRONT,
      backgroundFit: 'fill',
      elements: [
        { id: 'photo-back', type: 'shape', shape: 'roundedRect', x: 146, y: 150, w: 242, h: 262, radius: 12, fill: '#FFFFFF', z: 1 },
        { id: 'header-plate', type: 'shape', shape: 'roundedRect', x: 32, y: 8, w: 368, h: 142, radius: 16, fill: '#FFFFFF', stroke: '#0B3D91', strokeWidth: 3, z: 1 },
        { id: 'logo-badge', type: 'shape', shape: 'roundedRect', x: 48, y: 34, w: 68, h: 70, radius: 10, fill: '#ECF2FB', stroke: '#A0BBE2', strokeWidth: 2, z: 2 },
        { id: 'logo', type: 'logo', x: 48, y: 34, w: 68, h: 70, fit: 'contain', fontSize: 18, z: 3 },
        {
          id: 'school-name', type: 'field', field: 'institutionName', autoFit: true,
          x: 128, y: 32, w: 262, h: 44,
          fontSize: 23, fontWeight: 800, align: 'left',
          color: '#0B2A5B', uppercase: true, verticalAlign: 'middle', z: 3,
        },
        { id: 'school-accent', type: 'shape', shape: 'rect', x: 128, y: 84, w: 110, h: 4, fill: '#E11D48', z: 2 },
        {
          id: 'school-tagline', type: 'field', field: 'institutionTagline',
          x: 128, y: 90, w: 262, h: 22,
          fontSize: 11, fontWeight: 500, align: 'left',
          color: '#475569', verticalAlign: 'middle', z: 3,
        },
        {
          id: 'photo', type: 'photo',
          x: 146, y: 150, w: 242, h: 262,
          fit: 'cover', radius: 16, borderColor: '#FFFFFF', borderWidth: 4, z: 2,
        },
        { id: 'info-panel', type: 'shape', shape: 'roundedRect', x: 42, y: 412, w: 362, h: 232, radius: 6, fill: '#FFFFFF', z: 1 },
        {
          id: 'name', type: 'field', field: 'name', autoFit: true,
          x: 120, y: 418, w: 280, h: 48,
          fontSize: 30, fontWeight: 800, align: 'center',
          color: '#1E3A8A', uppercase: true, verticalAlign: 'middle', z: 3,
        },
        { id: 'name-underline', type: 'shape', shape: 'rect', x: 170, y: 468, w: 180, h: 3, fill: '#F4B400', z: 2 },
        {
          id: 'row-roll', type: 'field', field: 'rollNumber', label: 'Roll No.', labelWidth: 132,
          x: 54, y: 487, w: 310, h: 26,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-class', type: 'field', field: 'className', label: 'Class', labelWidth: 132,
          x: 54, y: 515, w: 310, h: 26,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-section', type: 'field', field: 'section', label: 'Section', labelWidth: 132,
          x: 54, y: 543, w: 310, h: 26,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-dob', type: 'field', field: 'dob', label: 'Date of Birth', labelWidth: 132,
          x: 54, y: 571, w: 310, h: 26,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-valid', type: 'field', field: 'validUpto', label: 'Valid Upto', labelWidth: 132,
          x: 54, y: 599, w: 310, h: 26,
          fontSize: 19, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        { id: 'qr-bg', type: 'shape', shape: 'roundedRect', x: 368, y: 470, w: 152, h: 166, radius: 10, fill: '#FFFFFF', stroke: '#CBD5E1', strokeWidth: 1, z: 2 },
        { id: 'qr', type: 'qr', field: 'qr', x: 392, y: 480, w: 108, h: 108, z: 3 },
        {
          id: 'qr-caption', type: 'text', text: 'Scan for Verification',
          x: 368, y: 600, w: 152, h: 22,
          fontSize: 11, fontWeight: 500, align: 'center', color: '#475569', verticalAlign: 'middle', z: 3,
        },
        { id: 'building-plaque', type: 'shape', shape: 'roundedRect', x: 192, y: 644, w: 170, h: 58, radius: 7, fill: '#FFFFFF', stroke: '#D2DAE6', strokeWidth: 1, z: 1 },
        {
          id: 'building-name', type: 'field', field: 'institutionName', autoFit: true,
          x: 194, y: 648, w: 166, h: 50,
          fontSize: 14, fontWeight: 800, align: 'center',
          color: '#0B2A5B', uppercase: true, verticalAlign: 'middle', z: 2,
        },
        { id: 'motto-panel', type: 'shape', shape: 'roundedRect', x: 308, y: 706, w: 212, h: 144, radius: 12, fill: '#012869', z: 1 },
        {
          id: 'motto', type: 'text', text: 'Proud to be a Champion',
          x: 316, y: 740, w: 196, h: 68,
          fontSize: 14, fontWeight: 800, align: 'center', color: '#FFFFFF', verticalAlign: 'middle', z: 2,
        },
      ],
    },
    back: {
      background: SPORTS_BACK,
      backgroundFit: 'fill',
      elements: [
        { id: 'name-plate', type: 'shape', shape: 'roundedRect', x: 155, y: 40, w: 231, h: 86, radius: 14, fill: '#FFFFFF', stroke: '#0B3D91', strokeWidth: 3, z: 1 },
        {
          id: 'back-name', type: 'field', field: 'institutionName', autoFit: true,
          x: 169, y: 44, w: 204, h: 40,
          fontSize: 20, fontWeight: 800, align: 'left',
          color: '#0B2A5B', uppercase: true, verticalAlign: 'middle', z: 2,
        },
        { id: 'back-accent', type: 'shape', shape: 'rect', x: 169, y: 86, w: 90, h: 4, fill: '#E11D48', z: 2 },
        {
          id: 'back-tagline', type: 'field', field: 'institutionTagline',
          x: 169, y: 92, w: 204, h: 22,
          fontSize: 10, fontWeight: 500, align: 'left',
          color: '#475569', verticalAlign: 'middle', z: 2,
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
    institutionName: { allowed: true, required: false },
  },
}

/** Sports Champion Clean — editable sports theme, CR80 landscape. */
export const SPORTS_CHAMPION_CLEAN_LANDSCAPE_DESIGN: CardDesign = {
  schema: 2,
  canvas: LANDSCAPE_CANVAS,
  orientation: 'LANDSCAPE',
  meta: {
    category: 'SCHOOL',
    tags: ['Sports Champion Clean', 'Sports', 'Student', 'Editable', 'Landscape'],
    card_style: 'BOTH_SIDES',
    card_size: 'CR80',
    safe_margin_mm: 3,
    branding: { tagline: 'Learn | Explore | Grow | Belong' },
  },
  typography: { font_family: 'Inter', base_size: 12 },
  palette: {
    ink: '#0B2A5B',
    accent: '#F4B400',
    panel: '#FFFFFF',
    muted: '#475569',
  },
  sides: {
    front: {
      background: SPORTS_FRONT_LANDSCAPE,
      backgroundFit: 'fill',
      elements: [
        { id: 'photo-back', type: 'shape', shape: 'roundedRect', x: 34, y: 132, w: 280, h: 230, radius: 12, fill: '#FFFFFF', z: 1 },
        { id: 'header-plate', type: 'shape', shape: 'roundedRect', x: 34, y: 8, w: 608, h: 124, radius: 16, fill: '#FFFFFF', stroke: '#0B3D91', strokeWidth: 3, z: 1 },
        { id: 'logo-badge', type: 'shape', shape: 'roundedRect', x: 48, y: 26, w: 66, h: 70, radius: 10, fill: '#ECF2FB', stroke: '#A0BBE2', strokeWidth: 2, z: 2 },
        { id: 'logo', type: 'logo', x: 48, y: 26, w: 66, h: 70, fit: 'contain', fontSize: 18, z: 3 },
        {
          id: 'school-name', type: 'field', field: 'institutionName', autoFit: true,
          x: 126, y: 26, w: 500, h: 44,
          fontSize: 24, fontWeight: 800, align: 'left',
          color: '#0B2A5B', uppercase: true, verticalAlign: 'middle', z: 3,
        },
        { id: 'school-accent', type: 'shape', shape: 'rect', x: 126, y: 80, w: 110, h: 4, fill: '#E11D48', z: 2 },
        {
          id: 'school-tagline', type: 'field', field: 'institutionTagline',
          x: 126, y: 86, w: 500, h: 22,
          fontSize: 11, fontWeight: 500, align: 'left',
          color: '#475569', verticalAlign: 'middle', z: 3,
        },
        {
          id: 'photo', type: 'photo',
          x: 34, y: 132, w: 280, h: 230,
          fit: 'cover', radius: 16, borderColor: '#FFFFFF', borderWidth: 4, z: 2,
        },
        { id: 'info-panel', type: 'shape', shape: 'roundedRect', x: 330, y: 142, w: 320, h: 236, radius: 6, fill: '#FFFFFF', z: 1 },
        {
          id: 'name', type: 'field', field: 'name', autoFit: true,
          x: 344, y: 150, w: 296, h: 46,
          fontSize: 26, fontWeight: 800, align: 'left',
          color: '#1E3A8A', uppercase: true, verticalAlign: 'middle', z: 3,
        },
        { id: 'name-underline', type: 'shape', shape: 'rect', x: 344, y: 198, w: 256, h: 3, fill: '#F4B400', z: 2 },
        {
          id: 'row-roll', type: 'field', field: 'rollNumber', label: 'Roll No.', labelWidth: 150,
          x: 346, y: 214, w: 292, h: 26,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-class', type: 'field', field: 'className', label: 'Class', labelWidth: 150,
          x: 346, y: 244, w: 292, h: 26,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-section', type: 'field', field: 'section', label: 'Section', labelWidth: 150,
          x: 346, y: 274, w: 292, h: 26,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-dob', type: 'field', field: 'dob', label: 'Date of Birth', labelWidth: 150,
          x: 346, y: 304, w: 292, h: 26,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        {
          id: 'row-valid', type: 'field', field: 'validUpto', label: 'Valid Upto', labelWidth: 150,
          x: 346, y: 334, w: 292, h: 26,
          fontSize: 17, fontWeight: 500, color: '#1F2937', labelColor: '#1F2937', z: 3,
        },
        { id: 'qr-bg', type: 'shape', shape: 'roundedRect', x: 656, y: 184, w: 192, h: 182, radius: 10, fill: '#FFFFFF', stroke: '#CBD5E1', strokeWidth: 1, z: 2 },
        { id: 'qr', type: 'qr', field: 'qr', x: 696, y: 200, w: 128, h: 128, z: 3 },
        {
          id: 'qr-caption', type: 'text', text: 'Scan for Verification',
          x: 656, y: 346, w: 192, h: 22,
          fontSize: 11, fontWeight: 500, align: 'center', color: '#475569', verticalAlign: 'middle', z: 3,
        },
        { id: 'building-plaque', type: 'shape', shape: 'roundedRect', x: 314, y: 372, w: 212, h: 54, radius: 7, fill: '#FFFFFF', stroke: '#D2DAE6', strokeWidth: 1, z: 1 },
        {
          id: 'building-name', type: 'field', field: 'institutionName', autoFit: true,
          x: 316, y: 376, w: 208, h: 46,
          fontSize: 13, fontWeight: 800, align: 'center',
          color: '#0B2A5B', uppercase: true, verticalAlign: 'middle', z: 2,
        },
        { id: 'motto-panel', type: 'shape', shape: 'roundedRect', x: 654, y: 396, w: 192, h: 132, radius: 12, fill: '#01235C', z: 1 },
        {
          id: 'motto', type: 'text', text: 'Proud to be a Champion',
          x: 662, y: 434, w: 176, h: 64,
          fontSize: 13, fontWeight: 800, align: 'center', color: '#FFFFFF', verticalAlign: 'middle', z: 2,
        },
      ],
    },
    back: {
      background: SPORTS_BACK_LANDSCAPE,
      backgroundFit: 'fill',
      elements: [
        { id: 'name-plate', type: 'shape', shape: 'roundedRect', x: 220, y: 32, w: 386, h: 84, radius: 14, fill: '#FFFFFF', stroke: '#0B3D91', strokeWidth: 3, z: 1 },
        {
          id: 'back-name', type: 'field', field: 'institutionName', autoFit: true,
          x: 236, y: 38, w: 354, h: 40,
          fontSize: 24, fontWeight: 800, align: 'left',
          color: '#0B2A5B', uppercase: true, verticalAlign: 'middle', z: 2,
        },
        { id: 'back-accent', type: 'shape', shape: 'rect', x: 236, y: 80, w: 110, h: 4, fill: '#E11D48', z: 2 },
        {
          id: 'back-tagline', type: 'field', field: 'institutionTagline',
          x: 236, y: 86, w: 354, h: 22,
          fontSize: 11, fontWeight: 500, align: 'left',
          color: '#475569', verticalAlign: 'middle', z: 2,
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
    institutionName: { allowed: true, required: false },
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
  {
    id: 'sports-champion',
    code: 'SPORTS-01',
    defaultName: 'Sports Champion Template',
    name: 'Sports Champion — Portrait',
    description: 'Illustrated sports theme with athlete, trophies and CR80 portrait layout.',
    audience: 'student_hero',
    design: SPORTS_CHAMPION_DESIGN,
  },
  {
    id: 'sports-champion-landscape',
    code: 'SPORTS-L-01',
    defaultName: 'Sports Champion Template — Landscape',
    name: 'Sports Champion — Landscape',
    description: 'The same Sports Champion artwork on a real CR80 landscape card.',
    audience: 'student_hero',
    design: SPORTS_CHAMPION_LANDSCAPE_DESIGN,
  },
  {
    id: 'sports-champion-clean',
    code: 'SPORTS-CLEAN-01',
    defaultName: 'Sports Champion Clean Template',
    name: 'Sports Champion Clean — Portrait',
    description: 'Sports artwork with an editable logo, school name, photo, details, QR and motto.',
    audience: 'student_hero',
    design: SPORTS_CHAMPION_CLEAN_DESIGN,
  },
  {
    id: 'sports-champion-clean-landscape',
    code: 'SPORTS-CLEAN-L-01',
    defaultName: 'Sports Champion Clean Template — Landscape',
    name: 'Sports Champion Clean — Landscape',
    description: 'The editable Sports Champion Clean layout on a real CR80 landscape card.',
    audience: 'student_hero',
    design: SPORTS_CHAMPION_CLEAN_LANDSCAPE_DESIGN,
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

  // Both Sports variants share the same artwork paths, so the Clean tag must be
  // checked before the original Sports Champion branch.
  const isSportsChampionClean = design.meta.tags.includes('Sports Champion Clean')
  if (isSportsChampionClean) {
    return cloneDesign(orientation === 'LANDSCAPE' ? SPORTS_CHAMPION_CLEAN_LANDSCAPE_DESIGN : SPORTS_CHAMPION_CLEAN_DESIGN)
  }

  const isSportsChampion = design.meta.tags.includes('Sports Champion')
    || Boolean(design.sides.front.background?.includes('sports-champion-'))
  if (isSportsChampion) {
    return cloneDesign(orientation === 'LANDSCAPE' ? SPORTS_CHAMPION_LANDSCAPE_DESIGN : SPORTS_CHAMPION_DESIGN)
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
