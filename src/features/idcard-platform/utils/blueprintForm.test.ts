import assert from 'node:assert/strict'
import { test } from 'vitest'
import {
  detailToForm, emptyBlueprintForm, formToPayload, formToPreviewTemplate, validateBlueprintForm,
} from './blueprintForm.ts'
import type { BlueprintDetail } from '../types.ts'

test('empty blueprint form has safe defaults and requires a code', () => {
  const form = emptyBlueprintForm()
  assert.equal(form.orientation, 'PORTRAIT')
  assert.ok(form.field_layout.includes('name'))
  assert.ok(form.palette.accent)
  assert.match(validateBlueprintForm(form) ?? '', /Template code/)
  form.template_code = 'BLUE-01'
  form.name = 'Blue Card'
  assert.equal(validateBlueprintForm(form), null)
})

test('validation rejects invalid codes, names and empty field sets', () => {
  const form = emptyBlueprintForm()
  form.template_code = 'bad code!'
  assert.match(validateBlueprintForm(form) ?? '', /Template code/)

  form.template_code = 'BLUE-01'
  form.name = ' '
  assert.match(validateBlueprintForm(form) ?? '', /name/)

  form.name = 'Blue Card'
  form.field_layout = []
  assert.match(validateBlueprintForm(form) ?? '', /field/)
})

test('payload trims and normalises values for the platform API', () => {
  const form = emptyBlueprintForm()
  form.template_code = '  BLUE-01  '
  form.name = '  Blue Card  '
  form.audience = ' Student_Hero '
  const payload = formToPayload(form)
  assert.equal(payload.template_code, 'BLUE-01')
  assert.equal(payload.name, 'Blue Card')
  assert.equal(payload.audience, 'student_hero')
})

test('preview template reflects current form design', () => {
  const form = emptyBlueprintForm()
  form.template_code = 'HERO-02'
  form.name = 'Hero Blue'
  form.palette.accent = '#123456'
  form.field_layout = ['name', 'qr']
  const preview = formToPreviewTemplate(form)
  assert.equal(preview.code, 'HERO-02')
  assert.equal(preview.frontStyle, 'hero')
  assert.equal(preview.accent, '#123456')
  assert.deepEqual(preview.fields, ['name', 'qr'])
})

test('draft snapshot round-trips back into the editable form', () => {
  const form = formToPayload(emptyBlueprintForm())
  form.template_code = 'VISITOR-01'
  form.name = 'Visitor Pass'
  form.audience = 'visitor'
  const detail: BlueprintDetail = {
    id: 'bp1', template_code: form.template_code, name: form.name, audience: form.audience,
    orientation: 'PORTRAIT', status: 'DRAFT', latest_version: 1, created_by: 'pa1',
    created_at: '2026-11-27T00:00:00Z', updated_at: '2026-11-27T00:00:00Z',
    versions: [{
      id: 'v1', blueprint_id: 'bp1', version: 1, status: 'DRAFT',
      snapshot: {
        front_layout: form.front_layout, back_layout: form.back_layout,
        palette: form.palette, field_layout: form.field_layout,
        animation_preset: form.animation_preset,
      },
      created_at: '2026-11-27T00:00:00Z',
    }],
  }
  const restored = detailToForm(detail)
  assert.equal(restored.template_code, 'VISITOR-01')
  assert.equal(restored.audience, 'visitor')
  assert.deepEqual(restored.palette, form.palette)
  assert.deepEqual(restored.field_layout, form.field_layout)
})
