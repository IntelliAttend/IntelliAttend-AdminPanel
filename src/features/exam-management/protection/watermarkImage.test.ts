import { describe, expect, it } from 'vitest'
import { buildWatermarkImage } from './watermarkImage'

/** Decode the data-URI back to the raw SVG so assertions read naturally. */
function decode(dataUri: string): string {
  const prefix = 'url("data:image/svg+xml;charset=utf-8,'
  expect(dataUri.startsWith(prefix)).toBe(true)
  expect(dataUri.endsWith('")')).toBe(true)
  const encoded = dataUri.slice(prefix.length, -2)
  // encodeURIComponent leaves the parentheses the tests look for intact but
  // escapes the XML punctuation, so decodeURIComponent restores the SVG text.
  return decodeURIComponent(encoded)
}

describe('buildWatermarkImage', () => {
  it('renders a faint diagonal SVG data-URI background', () => {
    const svg = decode(buildWatermarkImage(['a@school.edu', 'Test School', '11/12/2026 20:05']))

    expect(svg).toContain('<svg')
    expect(svg).toContain('rotate(-28)')
    expect(svg).toContain('fill-opacity="0.07"')
    // Identity, institution and timestamp all survive into the tile.
    expect(svg).toContain('a@school.edu')
    expect(svg).toContain('Test School')
    expect(svg).toContain('11/12/2026 20:05')
  })

  it('emits one text row per stamp line', () => {
    const svg = decode(buildWatermarkImage(['one', 'two', 'three']))
    expect(svg.match(/<text /g)).toHaveLength(3)
  })

  it('escapes XML so a crafted name cannot break or inject into the SVG', () => {
    const svg = decode(buildWatermarkImage(['A & B <script>alert("x")</script>']))

    expect(svg).toContain('A &amp; B &lt;script&gt;')
    expect(svg).not.toContain('<script>')
  })
})
