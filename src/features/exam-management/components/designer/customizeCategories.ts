/** Categories shown in the Customize workspace's left-hand navigation. */
export type CustomizeCategory =
  | 'document'
  | 'page'
  | 'templates'
  | 'layout'
  | 'margins'
  | 'spacing'
  | 'typography'
  | 'font-size'
  | 'font-family'
  | 'colors'
  | 'header'
  | 'footer'
  | 'logos'
  | 'borders'
  | 'sections'

export interface CustomizeCategoryMeta {
  id: CustomizeCategory
  label: string
  description: string
}

/** Ordered exactly as requested for the Phase 12 customization experience. */
export const CUSTOMIZE_CATEGORIES: CustomizeCategoryMeta[] = [
  {
    id: 'document',
    label: 'Document settings',
    description: 'Template identity, print preference and save state.',
  },
  {
    id: 'page',
    label: 'Page format',
    description: 'Paper size, orientation and single/double-sided printing.',
  },
  {
    id: 'templates',
    label: 'Templates',
    description: 'Template library actions and quick paper presets.',
  },
  {
    id: 'layout',
    label: 'Layout',
    description: 'Header and footer dimensions and alignment.',
  },
  {
    id: 'margins',
    label: 'Margins',
    description: 'Printable content box in millimetres.',
  },
  {
    id: 'spacing',
    label: 'Spacing',
    description: 'Space between questions and around separators.',
  },
  {
    id: 'typography',
    label: 'Typography',
    description: 'Line height, letter spacing and alignment.',
  },
  {
    id: 'font-size',
    label: 'Font size',
    description: 'Text sizes for the header, body and footer.',
  },
  {
    id: 'font-family',
    label: 'Font family',
    description: 'Typeface used by each paper region.',
  },
  {
    id: 'colors',
    label: 'Colors',
    description: 'Page surface and text colours.',
  },
  {
    id: 'header',
    label: 'Header',
    description: 'Institution block, spacing and separator.',
  },
  {
    id: 'footer',
    label: 'Footer',
    description: 'Footer slots, page number and separator.',
  },
  {
    id: 'logos',
    label: 'Logos',
    description: 'College crest and the additional logo slot.',
  },
  {
    id: 'borders',
    label: 'Borders & background',
    description: 'Page border, surface and separator lines.',
  },
  {
    id: 'sections',
    label: 'Sections & questions',
    description: 'Section headings, instructions, marks and numbering.',
  },
]

export const CUSTOMIZE_LABELS: Record<CustomizeCategory, string> = Object.fromEntries(
  CUSTOMIZE_CATEGORIES.map((category) => [category.id, category.label]),
) as Record<CustomizeCategory, string>

export const CUSTOMIZE_DESCRIPTIONS: Record<CustomizeCategory, string> = Object.fromEntries(
  CUSTOMIZE_CATEGORIES.map((category) => [category.id, category.description]),
) as Record<CustomizeCategory, string>
