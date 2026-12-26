import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = (name: string) =>
  readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')

describe('UI-001 room dialog close handler', () => {
  it('AddRoomDialog closes via onClose instead of recursing', () => {
    const code = source('AddRoomDialog.tsx')
    expect(code).toContain('onClose()')
    // A self-call inside handleClose overflowed the stack on every save.
    const closeBody = code.slice(code.indexOf('const handleClose'), code.indexOf('const handleSubmit'))
    expect(closeBody).not.toMatch(/\bhandleClose\(\)/)
  })

  it('EditRoomDialog closes via onClose instead of recursing', () => {
    const code = source('EditRoomDialog.tsx')
    const closeBody = code.slice(code.indexOf('const handleClose'), code.indexOf('const handleSubmit'))
    expect(closeBody).toContain('onClose()')
    expect(closeBody).not.toMatch(/\bhandleClose\(\)/)
  })
})

describe('UI-002 edit dialog seeding', () => {
  it('seeds room number from the selected room', () => {
    expect(source('EditRoomDialog.tsx')).toContain(
      "useState(room?.room_number || '')",
    )
  })
})
