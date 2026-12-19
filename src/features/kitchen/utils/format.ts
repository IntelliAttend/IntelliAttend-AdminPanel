import { buildCsv } from '@shared/utils/csv'

/** Local calendar date (YYYY-MM-DD) rather than a UTC-shifted ISO day. */
export function todayIso() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

/** Download the current report rows as a CSV file.
 *
 * Header-first (no metadata block) so the file stays directly importable
 * by spreadsheet/data tools; quoting/BOM/CRLF handling comes from the
 * shared CSV builder (@shared/utils/csv).
 */
export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return
  const headers = Object.keys(rows[0])
  const csv = buildCsv({
    filename,
    columns: headers,
    rows: rows.map((row) => headers.map((h) => row[h] as string | number | boolean | null | undefined)),
  })
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
