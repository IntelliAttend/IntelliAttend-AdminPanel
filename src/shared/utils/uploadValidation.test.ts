import { describe, expect, it } from 'vitest'
import {
  MB,
  isSafeVersionToken,
  validateBoardFirmware,
  validateMediaFile,
  validatePlanImage,
  validateUpload,
} from './uploadValidation'

describe('uploadValidation (QE-012)', () => {
  it('rejects empty and oversize files with a sized message', () => {
    expect(validateUpload({ name: 'a.pdf', size: 0 }, { maxBytes: 10 * MB })).toMatch(/empty/)
    expect(validateUpload({ name: 'a.pdf', size: 11 * MB }, { maxBytes: 10 * MB })).toMatch(/max 10 MB/)
    expect(validateUpload({ name: 'a.pdf', size: 10 * MB }, { maxBytes: 10 * MB })).toBeNull()
  })

  it('enforces extension allowlists case-insensitively', () => {
    expect(validateUpload({ name: 'Deck.PDF', size: 5 }, { maxBytes: 10 * MB, allowedExtensions: ['pdf'] })).toBeNull()
    expect(validateUpload({ name: 'setup.exe', size: 5 }, { maxBytes: 10 * MB, allowedExtensions: ['pdf'] })).toMatch(/not allowed/)
    expect(validateUpload({ name: 'noext', size: 5 }, { maxBytes: 10 * MB, allowedExtensions: ['pdf'] })).toMatch(/not allowed/)
  })

  it('plan image mirrors backend limits (2 MiB, image types)', () => {
    expect(validatePlanImage({ name: 'p.png', size: 1 * MB, type: 'image/png' })).toBeNull()
    expect(validatePlanImage({ name: 'p.png', size: 3 * MB, type: 'image/png' })).toMatch(/2 MB/)
    expect(validatePlanImage({ name: 'p.exe', size: 10, type: 'image/png' })).toMatch(/not allowed/)
    expect(validatePlanImage({ name: 'p.png', size: 10, type: 'text/html' })).toMatch(/PNG, JPEG/)
  })

  it('board firmware is .exe-only and capped at 50 MiB', () => {
    expect(validateBoardFirmware({ name: 'IntelliAttendSmartBoard-1.2.0-Setup.exe', size: 40 * MB })).toBeNull()
    expect(validateBoardFirmware({ name: 'notes.pdf', size: 10 })).toMatch(/not allowed/)
    expect(validateBoardFirmware({ name: 'setup.exe', size: 51 * MB })).toMatch(/50 MB/)
  })

  it('media files mirror the 50 MB artifact policy', () => {
    expect(validateMediaFile({ name: 'clip.mp4', size: 50 * MB }, ['mp4'])).toBeNull()
    expect(validateMediaFile({ name: 'clip.mp4', size: 51 * MB }, ['mp4'])).toMatch(/50 MB/)
  })

  it('version tokens reject path tricks', () => {
    expect(isSafeVersionToken('1.2.0')).toBe(true)
    expect(isSafeVersionToken('2.4.1+7')).toBe(false) // '+' handled by caller before this check
    expect(isSafeVersionToken('../etc/passwd')).toBe(false)
    expect(isSafeVersionToken('a/b')).toBe(false)
    expect(isSafeVersionToken('')).toBe(false)
  })
})
