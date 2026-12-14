import assert from 'node:assert/strict'
import { test } from 'vitest'
import { defaultTemplateIdForRole, resolveTemplateForRole } from './bookingDefaults.ts'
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

test('a chosen student template survives selecting a person', () => {
  const templates = [template('HERO-01', 'student_hero'), template('PRO-01', 'professional')]
  assert.equal(resolveTemplateForRole(templates, 'student', 'HERO-01'), 'HERO-01')
})

test('a template that does not fit the person falls back to the role default', () => {
  const templates = [template('HERO-01', 'student_hero'), template('PRO-01', 'professional')]
  assert.equal(resolveTemplateForRole(templates, 'student', 'PRO-01'), '')
  assert.equal(resolveTemplateForRole(templates, 'faculty', 'HERO-01'), 'PRO-01')
})
