import assert from 'node:assert/strict'
import { test } from 'vitest'
import { audienceLabel, templateDisplayName, templateSpec } from './templateSpec.ts'
import type { CardTemplateMock } from '../types.ts'
import type { CardDesign } from '../design/types.ts'

const template = (overrides: Partial<CardTemplateMock> = {}): CardTemplateMock => ({
  id: 'tpl',
  code: 'TPL-01',
  name: 'Template',
  audience: 'student_floral',
  description: '',
  fields: [],
  frontStyle: 'floral',
  backStyle: 'floral',
  accent: '#0d9488',
  enabled: true,
  version: 1,
  ...overrides,
})

const design = (overrides: Partial<CardDesign> = {}): CardDesign => ({
  schema: 2,
  canvas: { width: 540, height: 860, unit: 'px' },
  orientation: 'PORTRAIT',
  meta: { category: 'SCHOOL', tags: [], card_style: 'BOTH_SIDES', card_size: 'CR80', safe_margin_mm: 3 },
  typography: { font_family: 'Inter', base_size: 12 },
  palette: { ink: '#000', accent: '#0d9488', panel: '#fff', muted: '#666' },
  sides: {
    front: { elements: [] },
    back: { elements: [{ id: 'back-1', type: 'text', x: 0, y: 0, w: 10, h: 10 }] },
  },
  field_policy: {},
  ...overrides,
})

test('legacy themes fall back to portrait and read the size from the name', () => {
  const portrait = template()
  assert.deepEqual(templateSpec(portrait), {
    audience: 'Student',
    orientation: 'Portrait',
    sides: 'Front & back',
    cardSize: 'CR80',
    version: 'v1',
    status: 'Active',
  })

  assert.equal(
    templateSpec(template({ name: 'Adventure School Template - Landscape' })).orientation,
    'Landscape',
  )
})

test('data-driven designs use their own orientation and card style', () => {
  const landscape = template({ design: design({ orientation: 'LANDSCAPE' }) })
  const frontOnly = template({
    design: design({
      meta: { category: 'SCHOOL', tags: [], card_style: 'FRONT', card_size: 'A4', safe_margin_mm: 3 },
    }),
  })

  assert.equal(templateSpec(landscape).orientation, 'Landscape')
  assert.equal(templateSpec(landscape).sides, 'Front & back')
  assert.equal(templateSpec(frontOnly).sides, 'Front only')
  assert.equal(templateSpec(frontOnly).cardSize, 'A4')
})

test('a design with no back elements is treated as front only', () => {
  const noBack = template({
    design: design({ sides: { front: { elements: [] }, back: { elements: [] } } }),
  })
  assert.equal(templateSpec(noBack).sides, 'Front only')
})

test('audience labels and retired status are humanised', () => {
  assert.equal(audienceLabel('student_vehicles'), 'Student')
  assert.equal(audienceLabel('professional'), 'Staff')
  assert.equal(audienceLabel('visitor'), 'Visitor')
  assert.equal(audienceLabel('contractor_agency'), 'Contractor Agency')

  const retired = template({ audience: 'professional', enabled: false, version: 3 })
  assert.equal(templateSpec(retired).status, 'Retired')
  assert.equal(templateSpec(retired).version, 'v3')
})

test('display name drops only a trailing version suffix', () => {
  assert.equal(
    templateDisplayName('Adventure School Template - Landscape (v1)'),
    'Adventure School Template - Landscape',
  )
  assert.equal(templateDisplayName('Flower New One'), 'Flower New One')
  assert.equal(templateDisplayName('Class of (v2) 2026'), 'Class of (v2) 2026')
})
