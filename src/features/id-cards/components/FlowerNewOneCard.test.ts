/**
 * Content-model tests for the isolated flower_new_one theme.
 *
 * The visual component itself is TSX; these tests cover the pure data helpers
 * that drive both sides of the card (routing, detail rows, mottos, footer).
 */
import assert from 'node:assert/strict'
import { test } from 'vitest'
import {
  FLOWER_NEW_ONE_DEFAULT_FIELDS,
  FLOWER_NEW_ONE_FOOTER,
  FLOWER_NEW_ONE_FIELD_LABELS,
  flowerNewOneFieldValue,
  flowerNewOneMottos,
  flowerNewOneVisibleFields,
  isFlowerNewOneTemplate,
} from '../utils/flowerNewOne.ts'
import type { CardTemplateMock, PersonMock } from '../types.ts'

const person: PersonMock = {
  id: 'STU-1',
  name: 'K AJAY KUMAR',
  type: 'student',
  rollNumber: '22N31A6683',
  admissionNo: '22N31A6683',
  className: 'B.Tech',
  fatherName: 'K. Ramesh Kumar',
  village: 'Guntur',
  phone: '+91 98765 43210',
  category: 'OBC',
}

const template = (code: string, frontStyle: string, id = 'tpl'): CardTemplateMock => ({
  id, code, name: code, audience: 'student_floral', description: '',
  fields: [...FLOWER_NEW_ONE_DEFAULT_FIELDS, 'name', 'photo', 'qr'],
  frontStyle, backStyle: frontStyle, accent: '#EC5F93', enabled: true, version: 1,
})

test('front shows the six default rows in reference order', () => {
  assert.deepEqual([...FLOWER_NEW_ONE_DEFAULT_FIELDS], [
    'admissionNo', 'className', 'fatherName', 'village', 'phone', 'category',
  ])
  const rows = flowerNewOneVisibleFields(
    ['name', ...FLOWER_NEW_ONE_DEFAULT_FIELDS, 'photo', 'qr'], person,
  )
  assert.deepEqual(rows, [...FLOWER_NEW_ONE_DEFAULT_FIELDS])
  assert.deepEqual(rows.map((field) => FLOWER_NEW_ONE_FIELD_LABELS[field]), [
    'Admission No', 'Class', 'Father Name', 'Village', 'Phone No', 'Category',
  ])
  assert.deepEqual(rows.map((field) => flowerNewOneFieldValue(field, person)), [
    '22N31A6683', 'B.Tech', 'K. Ramesh Kumar', 'Guntur', '+91 98765 43210', 'OBC',
  ])
})

test('missing optional fields hide their rows; admissionNo falls back to roll number', () => {
  const sparse: PersonMock = { ...person, fatherName: undefined, village: undefined, phone: undefined, category: undefined, admissionNo: undefined }
  const rows = flowerNewOneVisibleFields(template('flower_new_one', 'flower_new_one').fields, sparse)
  assert.deepEqual(rows, ['admissionNo', 'className'])
  assert.equal(flowerNewOneFieldValue('admissionNo', sparse), '22N31A6683')
})

test('staff templates can still show designation and department', () => {
  const fields = ['name', 'department', 'designation', 'photo', 'qr']
  const staff: PersonMock = { ...person, department: 'Campus Security', designation: 'Watchman' }
  assert.deepEqual(flowerNewOneVisibleFields(fields, staff), ['department', 'designation'])
})

test('footer has exactly the four configured values', () => {
  assert.deepEqual(FLOWER_NEW_ONE_FOOTER.map((item) => item.label), [
    'DISCIPLINE', 'KNOWLEDGE', 'COMPASSION', 'OPPORTUNITY',
  ])
  assert.deepEqual(FLOWER_NEW_ONE_FOOTER.map((item) => item.icon), ['book', 'bulb', 'heart', 'star'])
})

test('mottos read from institution data with a safe fallback', () => {
  assert.deepEqual(flowerNewOneMottos(['a', 'b', 'c']), ['a', 'b', 'c'])
  assert.deepEqual(flowerNewOneMottos(undefined), ['', '', ''])
  assert.deepEqual(flowerNewOneMottos(['a']), ['a', '', ''])
})

test('routing predicate matches only the new theme', () => {
  assert.equal(isFlowerNewOneTemplate(template('flower_new_one', 'flower_new_one')), true)
  assert.equal(isFlowerNewOneTemplate(template('FLOWER_NEW_ONE', 'flower_new_one')), true)
  assert.equal(isFlowerNewOneTemplate(template('CARS-01', 'speed', 'cars')), false)
  assert.equal(isFlowerNewOneTemplate(template('FLOWER-01', 'floral', 'tpl-flower')), false)
  assert.equal(isFlowerNewOneTemplate(template('HERO-01', 'hero')), false)
  assert.equal(isFlowerNewOneTemplate(template('PRO-01', 'professional')), false)
  assert.equal(isFlowerNewOneTemplate(null), false)
})
