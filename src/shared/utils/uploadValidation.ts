/**
 * Client-side upload validation (QE-012).
 *
 * These checks mirror the authoritative backend limits so users get an
 * immediate, comprehensible error instead of a late server rejection:
 *  - artifact kinds (leave/admission/exit/fee_refund/voucher): 10 MB
 *  - resource / media_push artifact kinds: 50 MB
 *  - hostel plan image: 2 MiB, PNG/JPEG/WebP/GIF (backend plans_router)
 *  - board firmware (.exe): 50 MiB (backend global Content-Length middleware)
 *
 * Client checks are usability only — the backend remains the security
 * boundary (extension/MIME allowlists + ClamAV in the artifact engine;
 * board firmware has NO server-side type/signature validation yet, which
 * is tracked as a backend action in BUG-TRACKER QE-012).
 */

export const MB = 1024 * 1024

export interface FileLike {
  name: string
  size: number
  type?: string
}

export function validateFileSize(file: FileLike, maxBytes: number): string | null {
  if (file.size <= 0) return 'The selected file is empty.'
  if (file.size > maxBytes) {
    const mb = Math.round((maxBytes / MB) * 10) / 10
    return `File is too large (max ${mb} MB).`
  }
  return null
}

function extensionOf(name: string): string {
  const idx = name.lastIndexOf('.')
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : ''
}

export function validateFileExtension(file: FileLike, allowed: string[]): string | null {
  const ext = extensionOf(file.name)
  if (!allowed.includes(ext)) {
    return `File type ".${ext || '?'}" is not allowed. Allowed: ${allowed.map((e) => `.${e}`).join(', ')}.`
  }
  return null
}

export function validateUpload(
  file: FileLike,
  opts: { maxBytes: number; allowedExtensions?: string[] },
): string | null {
  return (
    validateFileSize(file, opts.maxBytes) ??
    (opts.allowedExtensions ? validateFileExtension(file, opts.allowedExtensions) : null)
  )
}

/** Hostel plan image — mirrors backend: 2 MiB, png/jpeg/webp/gif. */
export function validatePlanImage(file: FileLike): string | null {
  const err = validateUpload(file, {
    maxBytes: 2 * MB,
    allowedExtensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'],
  })
  if (err) return err
  if (file.type && !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
    return 'Plan image must be PNG, JPEG, WebP or GIF.'
  }
  return null
}

/** Board firmware — mirrors backend 50 MiB cap; .exe only. */
export function validateBoardFirmware(file: FileLike): string | null {
  return validateUpload(file, { maxBytes: 50 * MB, allowedExtensions: ['exe'] })
}

/** Resource / media-push media — mirrors backend artifact policy (50 MB). */
export function validateMediaFile(file: FileLike, allowedExtensions: string[]): string | null {
  return validateUpload(file, { maxBytes: 50 * MB, allowedExtensions })
}

/**
 * Board release version parsed from the setup filename ends up in a
 * server-side filename; restrict it to a safe token on the client too
 * (backend interpolation is unsanitized — QE-012 backend action).
 */
export function isSafeVersionToken(version: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(version) && !version.includes('..')
}
