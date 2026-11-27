import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultTemplateIdForRole } from './bookingDefaults.ts'
import type { CardTemplateMock } from '../types.ts'

const template = (id: string, audience: string, enabled = true): CardTemplateMock => ({
  id, code: id, name: id, audience: audience as CardTemplateMock['audience'],
  description: '', fields: [], frontStyle: 'hero', backStyle: 'hero',
  accent: '#0d9488', enabled, version: 1,
})

test('faculty and staff get the professional template', () => {
  const templates = [
    template('HERO-01', 'student_hero'),
    template('PRO-01', 'professional'),
  ]
  assert.equal(defaultTemplateIdForRole(templates, 'faculty'), 'PRO-01')
  assert.equal(defaultTemplateIdForRole(templates, 'staff'), 'PRO-01')
})

test('students must select a template explicitly', () => {
  const templates = [
    template('HERO-01', 'student_hero'),
    template('PRO-01', 'professional'),
  ]
  assert.equal(defaultTemplateIdForRole(templates, 'student'), '')
})

test('disabled templates are skipped and missing matches return empty', () => {
  const templates = [template('PRO-01', 'professional', false)]
  assert.equal(defaultTemplateIdForRole(templates, 'faculty'), '')
  assert.equal(defaultTemplateIdForRole(templates, 'student'), '')
})
