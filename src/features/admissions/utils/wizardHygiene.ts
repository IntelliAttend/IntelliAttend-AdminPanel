/** Pure helpers shared by the New Admission wizard. */

export function todayIso(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
}

export function sortNatural<T>(items: T[], label: (item: T) => string): T[] {
  return [...items].sort((a, b) => naturalCompare(label(a), label(b)))
}

const SERVICE_LABELS: Record<string, string> = {
  dayscholar: 'Day Scholar',
  semiresidential: 'Semi-Residential',
}

/** Format configured service codes for display without changing their payload value. */
export function formatAdmissionService(value: string): string {
  return SERVICE_LABELS[value.trim().toLowerCase()]
    ?? value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ')
}

export function digitsOnly(value: string, maxLength = 15): string {
  return value.replace(/\D/g, '').slice(0, maxLength)
}
