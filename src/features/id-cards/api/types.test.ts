import assert from 'node:assert/strict'
import { test } from 'vitest'
import { errorCode, errorMessage } from './types.ts'

test('errorMessage surfaces the backend detail message for a duplicate UID', () => {
  const error = {
    response: { data: { detail: { error_code: 'UID_CONFLICT', message: 'UID is already registered' } } },
  }
  assert.equal(errorMessage(error), 'UID is already registered')
  assert.equal(errorCode(error), 'UID_CONFLICT')
})

test('errorMessage reads flattened API errors (global handler shape)', () => {
  const error = {
    response: {
      data: {
        success: false,
        error_code: 'ACTIVE_CARD_EXISTS',
        message: 'This physical card already has an active binding',
        trace_id: 'abc',
      },
    },
  }
  assert.equal(errorMessage(error), 'This physical card already has an active binding')
  assert.equal(errorCode(error), 'ACTIVE_CARD_EXISTS')
})

test('errorMessage handles FastAPI validation arrays', () => {
  const error = { response: { data: { detail: [{ msg: 'uid too short' }] } } }
  assert.equal(errorMessage(error), 'uid too short')
})

test('errorMessage falls back when no detail is available', () => {
  assert.equal(errorMessage(new Error('network')), 'Request failed. Please try again.')
})
