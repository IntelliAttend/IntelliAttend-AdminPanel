import assert from 'node:assert/strict'
import { test } from 'vitest'
import { adminScopeLabel, isActiveAdmin } from './accessUi.ts'

test('department scope requires a department id', () => {
  assert.equal(adminScopeLabel({ scope: 'DEPARTMENT', department_id: 'cse' }), 'Department: cse')
})

test('missing department falls back to institution scope', () => {
  assert.equal(adminScopeLabel({ scope: 'DEPARTMENT', department_id: null }), 'Institution')
  assert.equal(adminScopeLabel({ scope: 'INSTITUTION', department_id: null }), 'Institution')
})

test('only ACTIVE rows grant access', () => {
  assert.equal(isActiveAdmin({ status: 'ACTIVE' }), true)
  assert.equal(isActiveAdmin({ status: 'REVOKED' }), false)
})
