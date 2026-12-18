/**
 * Builds the tiled SVG data-URI used by the confidential-paper watermark.
 *
 * Kept dependency-free (no React, no MUI, no app imports) so it is cheap to
 * import and easy to unit-test. The watermark carries the signed-in identity,
 * institution and timestamp; every value is XML-escaped so an unusual name can
 * never break the SVG or inject markup.
 */

/** Rotate the text band so it reads diagonally across the tiled tile. */
const ROTATION_DEG = -28

/**
 * Tile geometry. Wide/tall enough that a long institution name (up to ~52
 * characters at this size) never clips at a tile seam, which keeps the lattice
 * pitch uniform instead of leaving stray fragments.
 */
const TILE_WIDTH = 440
const TILE_HEIGHT = 300

/** Vertical gap between the identity, institution and timestamp rows. */
const LINE_SPACING = 16

/** Faint enough to read the paper through, dark enough to survive a screenshot. */
const FILL_OPACITY = 0.07

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function buildWatermarkImage(lines: readonly string[]): string {
  const rows = lines
    .map(
      (line, index) =>
        `<text x="0" y="${(index - (lines.length - 1) / 2) * LINE_SPACING}">${escapeXml(line)}</text>`,
    )
    .join('')

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_WIDTH}" height="${TILE_HEIGHT}">` +
    `<g transform="translate(${TILE_WIDTH / 2} ${TILE_HEIGHT / 2}) rotate(${ROTATION_DEG})" ` +
    `text-anchor="middle" fill="#0f172a" fill-opacity="${FILL_OPACITY}" ` +
    `font-family="Inter, system-ui, -apple-system, 'Segoe UI', sans-serif" ` +
    `font-size="11.5" font-weight="600" letter-spacing="0.8">${rows}</g>` +
    `</svg>`

  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`
}
