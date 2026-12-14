import { describe, expect, it } from 'vitest'
import {
  DESIGN_SCHEMA_ID,
  DESIGN_SCHEMA_VERSION,
  clampDesign,
  createDefaultDesign,
  designFingerprint,
  formatPageNumber,
  normaliseDesign,
  pageDimensionsMm,
} from './designSchema'

describe('institution name defaults', () => {
  const defaults = {
    institutionName: 'Malla Reddy College of Engineering and Technology',
    institutionDetails: 'Maisammaguda, Dhulapally',
    institutionAliases: ['MRCET'],
  }

  it('replaces a stored acronym with the configured full institution name', () => {
    const design = normaliseDesign(
      { header: { institution: { name: 'mrcet' } } },
      defaults,
    )
    expect(design.header.institution.name).toBe(
      'Malla Reddy College of Engineering and Technology',
    )
  })

  it('keeps a stored name that is not a known short alias', () => {
    const design = normaliseDesign(
      { header: { institution: { name: 'MRCET Engineering College' } } },
      defaults,
    )
    expect(design.header.institution.name).toBe('MRCET Engineering College')
  })
})

describe('canonical design schema', () => {
  it('creates an A4 portrait default with a full header and footer', () => {
    const design = normaliseDesign(undefined)
    expect(design.schema).toBe(DESIGN_SCHEMA_ID)
    expect(design.version).toBe(DESIGN_SCHEMA_VERSION)
    expect(design.page.size).toBe('A4')
    expect(design.page.orientation).toBe('portrait')
    expect(design.page.margins).toEqual({ top: 18, right: 18, bottom: 18, left: 18 })
    expect(design.header.enabled).toBe(true)
    expect(design.header.left_logo.enabled).toBe(true)
    expect(design.header.institution.name.length).toBeGreaterThan(0)
    expect(design.header.right_logo.enabled).toBe(true)
    expect(design.footer.page_number.format).toBe('Page {page} of {pages}')
  })

  it('upgrades a legacy Phase 4 document in place', () => {
    const design = normaliseDesign({
      page: { size: 'A3', orientation: 'landscape', margins: '15mm' },
      header: { logo_left: true, institution_center: true, logo_right: true },
    })
    expect(design.page.size).toBe('A3')
    expect(design.page.orientation).toBe('landscape')
    expect(design.page.margins).toEqual({ top: 15, right: 15, bottom: 15, left: 15 })
    expect(design.header.left_logo.enabled).toBe(true)
    expect(design.header.institution.enabled).toBe(true)
    expect(design.header.right_logo.enabled).toBe(true)
    expect(design.version).toBe(DESIGN_SCHEMA_VERSION)
  })

  it('honours legacy header switches that turn elements off', () => {
    const design = normaliseDesign({
      page: { size: 'A4' },
      header: { logo_left: false, institution_center: false, logo_right: false },
    })
    expect(design.header.left_logo.enabled).toBe(false)
    expect(design.header.institution.enabled).toBe(false)
    expect(design.header.right_logo.enabled).toBe(false)
  })

  it('falls back to A4 portrait for unknown sizes and orientations', () => {
    const design = normaliseDesign({ page: { size: 'Letter', orientation: 'sideways' } })
    expect(design.page.size).toBe('A4')
    expect(design.page.orientation).toBe('portrait')
  })

  it('returns the correct millimetre geometry for every supported paper', () => {
    expect(pageDimensionsMm('A4', 'portrait')).toEqual({ width: 210, height: 297 })
    expect(pageDimensionsMm('A4', 'landscape')).toEqual({ width: 297, height: 210 })
    expect(pageDimensionsMm('A3', 'portrait')).toEqual({ width: 297, height: 420 })
    expect(pageDimensionsMm('A3', 'landscape')).toEqual({ width: 420, height: 297 })
    expect(pageDimensionsMm('LEGAL', 'portrait')).toEqual({ width: 216, height: 356 })
    expect(pageDimensionsMm('LEGAL', 'landscape')).toEqual({ width: 356, height: 216 })
  })

  it('clamps margins so the content area can never collapse', () => {
    const design = normaliseDesign({
      page: {
        size: 'A4',
        orientation: 'landscape',
        margins: { top: 500, right: 500, bottom: 500, left: 500 },
      },
    })
    expect(design.page.margins.top).toBeLessThanOrEqual(40)
    expect(design.page.margins.left).toBeLessThanOrEqual(40)
    expect(design.page.margins.top + design.page.margins.bottom).toBeLessThan(210 - 80)
    expect(design.page.margins.left + design.page.margins.right).toBeLessThan(297 - 60)
  })

  it('keeps header and footer inside a landscape page', () => {
    const design = normaliseDesign({
      page: { size: 'A4', orientation: 'landscape' },
      header: { height: 400 },
      footer: { height: 400 },
    })
    const usable = 210 - design.page.margins.top - design.page.margins.bottom
    expect(design.header.height + design.footer.height).toBeLessThan(usable)
    expect(design.header.height).toBeGreaterThanOrEqual(12)
    expect(design.footer.height).toBeGreaterThanOrEqual(8)
  })

  it('clamps logo dimensions to the header and page width', () => {
    const design = normaliseDesign({
      page: { size: 'A4' },
      header: {
        height: 30,
        left_logo: { width: 900, height: 900 },
        right_logo: { width: 900, height: 900 },
      },
    })
    expect(design.header.left_logo.width).toBeLessThanOrEqual(60)
    expect(design.header.left_logo.height).toBeLessThanOrEqual(design.header.height)
    expect(design.header.right_logo.width).toBeLessThanOrEqual(60)
  })

  it('normalises unknown fonts and weights to safe defaults', () => {
    const design = normaliseDesign({
      body: { font_family: 'Comic Sans', font_weight: 1234 },
    })
    expect(design.body.font_family).toBe('inter')
    expect(design.body.font_weight).toBe(400)
  })

  it('is idempotent', () => {
    const once = normaliseDesign({
      page: { size: 'LEGAL', orientation: 'landscape', margins: '22mm' },
      header: { height: 26, gap: 12 },
      footer: { height: 14 },
    })
    expect(clampDesign(once)).toEqual(once)
  })

  it('formats page numbers and leaves unknown tokens untouched', () => {
    expect(formatPageNumber('Page {page} of {pages}', 2, 5)).toBe('Page 2 of 5')
    expect(formatPageNumber('Sheet {page}/{pages} · {unknown}', 1, 3)).toBe(
      'Sheet 1/3 · {unknown}',
    )
  })

  it('produces a key-order-independent fingerprint', () => {
    const a = createDefaultDesign()
    const b = createDefaultDesign()
    const reordered = {
      elements: b.elements,
      sections: b.sections,
      exam: b.exam,
      body: b.body,
      footer: b.footer,
      header: b.header,
      page: b.page,
      version: b.version,
      schema: b.schema,
      meta: b.meta,
    }
    expect(designFingerprint(a)).toBe(designFingerprint(b))
    expect(designFingerprint(a)).toBe(designFingerprint(reordered))
  })

  it('normalises free positioning and canvas elements', () => {
    const design = normaliseDesign({
      page: { size: 'A4' },
      header: { offset_x: 3, offset_y: -2, rotation: 5 },
      exam: { offset_x: 1 },
      sections: [
        {
          id: 'section-a',
          title: 'SECTION A',
          title_style: { font_size: 14, italic: true, underline: true, text_align: 'left' },
        },
      ],
      elements: [
        { id: 'el-1', type: 'text', x: 10, y: 20, text: 'Hi', font_size: 12 },
        { id: 'el-2', type: 'line', x: 5, y: 8, width: 90 },
        { type: 'bogus' },
      ],
    })
    expect(design.header.offset_x).toBe(3)
    expect(design.header.offset_y).toBe(-2)
    expect(design.header.rotation).toBe(5)
    expect(design.exam.offset_x).toBe(1)
    expect(design.sections[0].title_style.font_size).toBe(14)
    expect(design.sections[0].title_style.italic).toBe(true)
    expect(design.sections[0].title_style.underline).toBe(true)
    expect(design.sections[0].title_style.text_align).toBe('left')
    expect(design.elements).toHaveLength(3)
    expect(design.elements[0]).toMatchObject({ type: 'text', text: 'Hi', x: 10, y: 20 })
    expect(design.elements[1]).toMatchObject({ type: 'line', width: 90, height: 0 })
    // Unknown types fall back to a text element rather than disappearing.
    expect(design.elements[2].type).toBe('text')
  })
})

describe('design schema v4 additions', () => {
  it('defaults the new metadata fields', () => {
    const design = createDefaultDesign()
    expect(design.version).toBe(DESIGN_SCHEMA_VERSION)
    expect(design.meta).toEqual({
      name: '',
      description: '',
      audience: '',
      level: '',
      language: 'en',
      tags: [],
    })
    expect(design.header.rows).toEqual([])
    expect(design.header.roll_no).toMatchObject({
      rows: 1,
      columns: 10,
      show_index: false,
      box_style: 'box',
    })
    expect(design.body.question_gap_mm).toBe(3)
    expect(design.body.keep_blocks_together).toBe(false)
    expect(design.exam).toMatchObject({ layout: 'inline', extra_rows: [] })
    expect(design.sections[0]).toMatchObject({
      marks_label: 'Marks',
      marks_alignment: 'right',
      keep_together: false,
    })
  })

  it('normalises and clamps the new fields without dropping them', () => {
    const design = normaliseDesign({
      meta: {
        name: 'Primary paper',
        audience: 'school',
        level: 'primary',
        language: 'en-IN',
        tags: ['term-1', 'term-1', ''],
      },
      header: {
        rows: [
          { id: 'r1', left: 'Class V', center: 'Catechism', right: '2026', visible: false },
        ],
        roll_no: { rows: 99, columns: -1, show_index: true, box_style: 'diagonal' },
      },
      body: { question_gap_mm: -10, keep_blocks_together: true },
      exam: {
        layout: 'stacked',
        extra_rows: [{ id: 'x1', label: 'Semester', value: 'IV' }],
      },
      sections: [
        {
          id: 's1',
          title: 'Section A',
          marks_label: 'Max. Marks',
          marks_alignment: 'middle',
          keep_together: true,
        },
      ],
    })

    expect(design.meta.audience).toBe('school')
    expect(design.meta.language).toBe('en-IN')
    expect(design.meta.tags).toEqual(['term-1', 'term-1'])
    expect(design.header.rows[0]).toMatchObject({
      left: 'Class V',
      visible: false,
    })
    expect(design.header.roll_no.rows).toBe(10)
    expect(design.header.roll_no.columns).toBe(0)
    expect(design.header.roll_no.box_style).toBe('box')
    expect(design.body.question_gap_mm).toBe(0)
    expect(design.body.keep_blocks_together).toBe(true)
    expect(design.exam.layout).toBe('stacked')
    expect(design.exam.extra_rows[0].value).toBe('IV')
    expect(design.sections[0].marks_label).toBe('Max. Marks')
    expect(design.sections[0].marks_alignment).toBe('right')
    expect(design.sections[0].keep_together).toBe(true)
  })

  it('falls back to safe values for malformed v4 documents', () => {
    const design = normaliseDesign({
      meta: 'not-an-object',
      header: { rows: 'nope', roll_no: { box_style: 'zigzag' } },
      exam: { layout: 'magazine', extra_rows: {} },
    })
    expect(design.meta.language).toBe('en')
    expect(design.header.rows).toEqual([])
    expect(design.header.roll_no.box_style).toBe('box')
    expect(design.exam.layout).toBe('inline')
    expect(design.exam.extra_rows).toEqual([])
  })
})


describe('legacy design compatibility (v1-v3)', () => {
  it('upgrades a minimal v1 document to the current schema', () => {
    const design = normaliseDesign({
      page: { size: 'A4', orientation: 'portrait', margins: '20mm' },
      header: { logo_left: true, institution_center: true, logo_right: true },
    })
    expect(design.version).toBe(DESIGN_SCHEMA_VERSION)
    expect(design.page.size).toBe('A4')
    expect(design.meta.audience).toBe('')
    expect(design.header.rows).toEqual([])
    expect(design.body.layout).toBe('flow')
    expect(design.sections.length).toBeGreaterThan(0)
  })

  it('keeps a v2 body/exam/footer shape while adding v4 defaults', () => {
    const design = normaliseDesign({
      version: 2,
      page: { size: 'A3', orientation: 'landscape', margins: '15mm' },
      body: { font_size: 12, layout: 'tabular', element_spacing: 5 },
      exam: { enabled: true, layout: 'stacked', extra_rows: [{ id: 'e1', label: 'Class', value: 'V' }] },
      footer: { enabled: true, height: 14 },
      header: { rows: [{ id: 'r1', left: 'Code', center: '', right: 'Time', font_size: 10, visible: true }] },
    })
    expect(design.version).toBe(DESIGN_SCHEMA_VERSION)
    expect(design.page.size).toBe('A3')
    expect(design.body.layout).toBe('tabular')
    expect(design.exam.layout).toBe('stacked')
    expect(design.exam.extra_rows[0]).toMatchObject({ label: 'Class', value: 'V' })
    expect(design.header.rows[0].left).toBe('Code')
    expect(design.header.roll_no.rows).toBeGreaterThanOrEqual(1)
  })

  it('preserves canvas elements and section styles from v3', () => {
    const design = normaliseDesign({
      version: 3,
      sections: [
        { id: 's1', title: 'Section A', marks_display: true, marks_per_question: 2, questions: 3 },
      ],
      elements: [
        { id: 'el-1', type: 'text', x: 10, y: 20, text: 'Legacy element', font_size: 12 },
      ],
    })
    expect(design.version).toBe(DESIGN_SCHEMA_VERSION)
    expect(design.elements).toHaveLength(1)
    expect(design.sections[0].title).toBe('Section A')
    expect(design.sections[0].marks_per_question).toBe(2)
  })
})
