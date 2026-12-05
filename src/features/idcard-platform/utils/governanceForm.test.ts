import assert from 'node:assert/strict'
import { test } from 'vitest'
import {
  emptyPresetForm, emptyQrConfigForm, presetToPayload,
  validatePresetForm, validateQrConfigForm,
} from './governanceForm.ts'

test('QR form defaults expose only institution name and status', () => {
  const form = emptyQrConfigForm()
  assert.equal(validateQrConfigForm(form), null)
  assert.deepEqual(form.exposed_fields, ['institution_name', 'status'])
  form.exposed_fields = ['name', 'rollNumber']
  assert.match(validateQrConfigForm(form) ?? '', /Exposed fields/)
})

test('QR expiry is bounded independently of card validity', () => {
  const form = emptyQrConfigForm()
  form.expiry_seconds = 10
  assert.match(validateQrConfigForm(form) ?? '', /expiry/)
  form.expiry_seconds = 900
  assert.equal(validateQrConfigForm(form), null)
})

test('preset form validates and converts transitions to a list', () => {
  const form = emptyPresetForm()
  assert.match(validatePresetForm(form) ?? '', /code/)
  form.code = 'OPTIONAL'
  form.name = 'Optional preset'
  assert.equal(validatePresetForm(form), null)
  const payload = presetToPayload(form)
  assert.deepEqual(payload.allowed_transitions, [
    'PENDING->APPROVED', 'APPROVED->GENERATED', 'GENERATED->ISSUED',
  ])
  assert.equal(payload.code, 'OPTIONAL')
})
