/**
 * Build a safe, unique PDF filename for one card: <Name>_<CardRef>.pdf.
 * The card reference is kept so reissued cards for the same person do not
 * overwrite each other.
 */
export function cardPdfFileName(personName: string | undefined, cardRef: string | undefined): string {
  const safe = (value: string | undefined) =>
    (value ?? '')
      .trim()
      .replace(/[^A-Za-z0-9-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60)

  const name = safe(personName) || 'CARDHOLDER'
  const reference = safe(cardRef) || 'CARD'
  return `${name}_${reference}.pdf`
}
