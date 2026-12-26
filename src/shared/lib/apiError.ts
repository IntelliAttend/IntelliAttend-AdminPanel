/**
 * UI-003: FastAPI validation errors are arrays of {loc, msg}, and many
 * endpoints return structured detail objects. Passing those straight into
 * setError() makes React try to render an object as a child (blank dialog /
 * crash). Normalise once, at the API boundary, into a human-readable string.
 */

export function detailToString(detail: unknown, fallback = 'Request failed'): string {
  if (typeof detail === 'string') return detail;

  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const record = item as Record<string, unknown>;
          const loc = Array.isArray(record.loc)
            ? record.loc.filter((part) => part !== 'body').join('.')
            : '';
          const message = record.msg ?? record.message ?? JSON.stringify(record);
          return loc ? `${loc}: ${String(message)}` : String(message);
        }
        return String(item);
      })
      .filter(Boolean)
      .join('\n');
  }

  if (detail && typeof detail === 'object') {
    const record = detail as Record<string, unknown>;
    if (typeof record.message === 'string') return record.message;
    if (typeof record.detail === 'string') return record.detail;
    try {
      return JSON.stringify(record);
    } catch {
      return fallback;
    }
  }

  return fallback;
}

export function normaliseApiError(error: unknown, fallback = 'Request failed'): string {
  if (error == null) return fallback;
  if (typeof error === 'string') return error;

  const err = error as Record<string, any>;
  const data = err.response?.data;
  if (data != null) {
    if (data.detail != null) return detailToString(data.detail, fallback);
    if (typeof data.message === 'string') return data.message;
  }
  if (typeof err.message === 'string' && err.message) return err.message;
  return fallback;
}
