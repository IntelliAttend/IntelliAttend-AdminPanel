export const formatCurrency = (amount: number | null | undefined, currency = 'INR') => {
  const value = Number(amount ?? 0)
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(value)
}

export const money = formatCurrency
