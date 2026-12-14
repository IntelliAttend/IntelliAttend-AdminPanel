import { describe, expect, it } from 'vitest'
import {
  actionLabel, actionTone, actorLabel, formatWhen, shortId, targetLabel,
} from './dashboardFormat'

describe('actionLabel', () => {
  it('humanises known audit codes', () => {
    expect(actionLabel('ID_CARD_BLUEPRINT_UNARCHIVED')).toBe('Blueprint restored')
    expect(actionLabel('ID_CARD_BLUEPRINT_ARCHIVED')).toBe('Blueprint archived')
  })

  it('falls back to title case for unknown codes', () => {
    expect(actionLabel('ID_CARD_QR_CONFIG_SYNCED')).toBe('Qr Config Synced')
  })
})

describe('actionTone', () => {
  it('colours restore/create/publish green', () => {
    expect(actionTone('ID_CARD_BLUEPRINT_UNARCHIVED')).toBe('success')
    expect(actionTone('ID_CARD_BLUEPRINT_CREATED')).toBe('success')
  })

  it('colours archive amber and delete/revoke red', () => {
    expect(actionTone('ID_CARD_BLUEPRINT_ARCHIVED')).toBe('warning')
    expect(actionTone('ID_CARD_BLUEPRINT_DELETED')).toBe('error')
  })
})

describe('targetLabel / shortId', () => {
  it('shows a friendly kind plus a truncated id', () => {
    expect(targetLabel('idcard_template_blueprint', 'bp_766c3e20f13843b48a2462f8'))
      .toBe('Blueprint · bp_766c3e20…')
  })

  it('keeps short ids intact and handles a missing id', () => {
    expect(shortId('bp_123')).toBe('bp_123')
    expect(targetLabel('idcard_qr_configuration')).toBe('QR config')
  })
})

describe('actorLabel', () => {
  it('shows the person part of an email', () => {
    expect(actorLabel('local.platform.admin@intelliattend.app')).toBe('local.platform.admin')
    expect(actorLabel(null, 'pa_123')).toBe('pa_123')
    expect(actorLabel()).toBe('—')
  })
})

describe('formatWhen', () => {
  it('formats without seconds or numeric-date ambiguity', () => {
    expect(formatWhen('2026-12-09T16:56:15Z')).toMatch(/9 Dec 2026/)
    expect(formatWhen('2026-12-09T16:56:15Z')).not.toMatch(/:15/)
  })

  it('passes through an unparseable value', () => {
    expect(formatWhen('not-a-date')).toBe('not-a-date')
  })
})
