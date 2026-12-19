export const money = (value: number | undefined | null, currency = 'INR'): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value ?? 0)

export const shortDate = (value: string | null | undefined): string =>
  value ? value.slice(0, 10) : '—'
